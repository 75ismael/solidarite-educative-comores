"""
Service d'inscription guichet/téléphone et d'import massif (Famille & Élève).
Garantit :
- la traçabilité de l'opérateur (`created_by`) ;
- le dédoublonnage strict sur (téléphone normalisé + nom/prénom élève + année scolaire) ;
- le contrôle explicite des notifications pour éviter tout envoi en rafale lors des imports.
"""
from __future__ import annotations

import csv
from dataclasses import dataclass
import io
import re
import uuid
from typing import Any

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.utils import timezone

from apps.core.emails import (
    send_support_request_confirmation,
)
from .models import Student, Subject, SupportRequest
from .normalization import (
    PLACEHOLDER_EMAIL_DOMAIN,
    build_student_dedup_key,
    default_school_year,
    is_placeholder_email,
    normalize_name_part,
    normalize_phone,
    normalize_school_year,
)

User = get_user_model()


def parse_bool(value: Any, default: bool = False) -> bool:
    if value is None or value == '':
        return default
    if isinstance(value, bool):
        return value
    text = str(value).strip().lower()
    if text in {'1', 'true', 'yes', 'oui', 'on', 'vrai'}:
        return True
    if text in {'0', 'false', 'no', 'non', 'off', 'faux'}:
        return False
    return default


def _normalize_choice_island(raw: Any) -> str:
    text = normalize_name_part(raw)
    mapping = {
        'ngazidja': 'NGAZIDJA',
        'grande comore': 'NGAZIDJA',
        'ndzuwani': 'NDZUWANI',
        'anjouan': 'NDZUWANI',
        'mwali': 'MWALI',
        'moheli': 'MWALI',
        'france': 'FRANCE',
        'autre': 'AUTRE',
    }
    upper = str(raw or '').strip().upper()
    if upper in {'NGAZIDJA', 'NDZUWANI', 'MWALI', 'FRANCE', 'AUTRE'}:
        return upper
    return mapping.get(text, 'NGAZIDJA')


def _normalize_school_level(raw: Any) -> str:
    upper = str(raw or '').strip().upper()
    if upper in {'PRIMAIRE', 'COLLEGE', 'LYCEE'}:
        return upper
    text = normalize_name_part(raw)
    if 'prim' in text:
        return 'PRIMAIRE'
    if 'lyc' in text:
        return 'LYCEE'
    return 'COLLEGE'


def _normalize_urgency(raw: Any) -> str:
    upper = str(raw or '').strip().upper()
    if upper in {'LOW', 'MEDIUM', 'HIGH', 'EXAM'}:
        return upper
    text = normalize_name_part(raw)
    if 'exam' in text or 'bac' in text or 'brevet' in text:
        return 'EXAM'
    if 'elev' in text or 'urgent' in text or 'haut' in text:
        return 'HIGH'
    if 'faibl' in text or 'continu' in text:
        return 'LOW'
    return 'MEDIUM'


def _normalize_format(raw: Any) -> str:
    upper = str(raw or '').strip().upper()
    if upper in {'REMOTE', 'IN_PERSON', 'EITHER'}:
        return upper
    text = normalize_name_part(raw)
    if 'dist' in text or 'visio' in text or 'ligne' in text:
        return 'REMOTE'
    if 'presen' in text or 'bureau' in text:
        return 'IN_PERSON'
    return 'EITHER'


def _resolve_subjects(payload: dict[str, Any]) -> list[Subject]:
    ids = payload.get('subjects_ids') or payload.get('subjects')
    if isinstance(ids, list) and ids and all(str(item).isdigit() for item in ids):
        resolved = list(Subject.objects.filter(id__in=[int(x) for x in ids]))
        if resolved:
            return resolved

    names_raw = payload.get('subjects_names') or payload.get('subjects')
    if isinstance(names_raw, list):
        names_list = [str(item).strip() for item in names_raw if str(item).strip()]
    elif isinstance(names_raw, str):
        names_list = [part.strip() for part in re.split(r'[;,|]', names_raw) if part.strip()]
    else:
        names_list = []

    if names_list:
        all_subjects = list(Subject.objects.filter(is_active=True))
        by_norm = {normalize_name_part(s.name): s for s in all_subjects}
        matched: list[Subject] = []
        for raw_name in names_list:
            norm = normalize_name_part(raw_name)
            subj = by_norm.get(norm)
            if subj is None:
                subj = next((s for key, s in by_norm.items() if norm and norm in key), None)
            if subj and subj not in matched:
                matched.append(subj)
        if matched:
            return matched

    raise ValueError('Veuillez sélectionner ou préciser au moins une matière valide.')


def find_duplicate_student(
    phone: str,
    first_name: str,
    last_name: str,
    school_year: str,
) -> Student | None:
    dedup_key = build_student_dedup_key(phone, first_name, last_name, school_year)
    if not dedup_key:
        return None

    exact = Student.objects.select_related('parent').filter(dedup_key=dedup_key).first()
    if exact is not None:
        return exact

    norm_phone = normalize_phone(phone)
    norm_first = normalize_name_part(first_name)
    norm_last = normalize_name_part(last_name)
    norm_year = normalize_school_year(school_year)

    candidates = Student.objects.select_related('parent').filter(
        school_year=norm_year,
        contact_phone_normalized=norm_phone,
    )
    for student in candidates:
        if (
            normalize_name_part(student.first_name) == norm_first
            and normalize_name_part(student.last_name) == norm_last
        ):
            return student
    return None


def _split_parent_name(payload: dict[str, Any]) -> tuple[str, str]:
    first = str(payload.get('parent_first_name') or '').strip()
    last = str(payload.get('parent_last_name') or '').strip()
    if first and last:
        return first[:150], last[:150]
    full_name = str(payload.get('parent_full_name') or '').strip()
    if full_name:
        parts = full_name.split()
        if len(parts) == 1:
            return parts[0][:150], parts[0][:150]
        return parts[0][:150], ' '.join(parts[1:])[:150]
    if first or last:
        return (first or 'Parent')[:150], (last or first or 'Responsable')[:150]
    return '', ''


def _find_or_create_parent(
    *,
    operator,
    parent_first_name: str,
    parent_last_name: str,
    norm_phone: str,
    parent_email: str,
    island: str,
    city: str,
) -> tuple[Any, bool]:
    clean_email = (parent_email or '').strip().lower()
    if clean_email:
        existing_by_email = User.objects.filter(email__iexact=clean_email).first()
        if existing_by_email is not None:
            if not (existing_by_email.phone or '').strip() and norm_phone:
                existing_by_email.phone = norm_phone
                existing_by_email.save(update_fields=['phone'])
            return existing_by_email, False

    tail = norm_phone[-7:] if len(norm_phone) >= 7 else norm_phone
    if tail:
        candidates = User.objects.filter(role=User.Role.PARENT, phone__icontains=tail)
        for candidate in candidates:
            if normalize_phone(candidate.phone) == norm_phone:
                return candidate, False

    if not clean_email:
        slug_digits = re.sub(r'\D', '', norm_phone)[-10:] or uuid.uuid4().hex[:8]
        clean_email = f'famille.{slug_digits}.{uuid.uuid4().hex[:6]}@{PLACEHOLDER_EMAIL_DOMAIN}'

    username_base = re.sub(r'[^a-z0-9_]', '', clean_email.split('@')[0].lower()) or 'famille'
    username = f'{username_base[:20]}_{uuid.uuid4().hex[:6]}'

    parent = User(
        username=username,
        email=clean_email,
        first_name=parent_first_name,
        last_name=parent_last_name,
        role=User.Role.PARENT,
        phone=norm_phone,
        island=island,
        city=city[:100],
        email_verified=False,
        is_active=True,
        created_by=operator,
    )
    parent.set_unusable_password()
    parent.save()
    return parent, True


def _create_optional_student_user(
    *,
    operator,
    student_email: str,
    parent_email: str,
    student_first_name: str,
    student_last_name: str,
    island: str,
    city: str,
):
    clean_email = (student_email or '').strip().lower()
    if not clean_email:
        return None
    try:
        validate_email(clean_email)
    except DjangoValidationError as exc:
        raise ValueError("L'adresse e-mail de l'élève est invalide.") from exc

    if clean_email == (parent_email or '').strip().lower():
        raise ValueError("L'adresse e-mail de l'élève doit être différente de celle du parent.")

    if User.objects.filter(email__iexact=clean_email).exists():
        raise ValueError("Cette adresse e-mail élève est déjà associée à un compte existant.")

    username_base = re.sub(r'[^a-z0-9_]', '', clean_email.split('@')[0].lower()) or 'eleve'
    username = f'{username_base[:20]}_{uuid.uuid4().hex[:6]}'
    student_user = User(
        username=username,
        email=clean_email,
        first_name=student_first_name[:150],
        last_name=student_last_name[:150],
        role=User.Role.STUDENT,
        island=island,
        city=city[:100],
        email_verified=False,
        is_active=True,
        created_by=operator,
    )
    student_user.set_unusable_password()
    student_user.save()
    return student_user


@dataclass
class IntakeResult:
    created: bool
    duplicate: bool
    student: Student
    support_request: SupportRequest | None
    parent_created: bool
    notifications_sent: bool
    student_account_created: bool = False


def process_family_student_intake(
    payload: dict[str, Any],
    *,
    operator,
    default_channel: str = 'OFFICE',
    default_send_notifications: bool = False,
) -> IntakeResult:
    """
    Crée (ou dédoublonne) un dossier Famille + Élève + Demande de soutien.
    Lève ValueError en cas de champ requis manquant ou invalide.
    """
    parent_first_name, parent_last_name = _split_parent_name(payload)
    if not parent_first_name:
        raise ValueError('Le nom complet du parent / représentant légal est obligatoire.')

    raw_phone = payload.get('parent_phone') or payload.get('phone') or ''
    norm_phone = normalize_phone(raw_phone)
    if len(re.sub(r'\D', '', norm_phone)) < 7:
        raise ValueError('Un numéro de téléphone valide (au moins 7 chiffres) est obligatoire.')

    student_first_name = str(payload.get('student_first_name') or '').strip()
    student_last_name = str(payload.get('student_last_name') or '').strip()
    if not student_first_name or not student_last_name:
        raise ValueError("Le prénom et le nom de l'élève sont obligatoires.")

    grade = str(payload.get('grade') or '').strip()
    if not grade:
        raise ValueError("La classe de l'élève est obligatoire.")

    city = str(payload.get('city') or '').strip()
    if not city:
        raise ValueError('La ville ou le village est obligatoire.')

    school_year = normalize_school_year(payload.get('school_year'))
    island = _normalize_choice_island(payload.get('island'))
    school_level = _normalize_school_level(payload.get('school_level'))
    urgency = _normalize_urgency(payload.get('urgency'))
    format_pref = _normalize_format(payload.get('format_preference'))
    subjects = _resolve_subjects(payload)

    difficulties = str(payload.get('difficulties_description') or '').strip()
    if len(difficulties) < 10:
        difficulties = difficulties or 'Inscription enregistrée au bureau par la coordination.'

    channel = str(payload.get('intake_channel') or default_channel).strip().upper()
    if channel not in {'ONLINE', 'OFFICE', 'PHONE', 'IMPORT'}:
        channel = default_channel

    send_welcome = parse_bool(
        payload.get('send_welcome_notifications'),
        default=default_send_notifications,
    )

    with transaction.atomic():
        duplicate_student = find_duplicate_student(
            norm_phone,
            student_first_name,
            student_last_name,
            school_year,
        )
        if duplicate_student is not None:
            return IntakeResult(
                created=False,
                duplicate=True,
                student=duplicate_student,
                support_request=None,
                parent_created=False,
                notifications_sent=False,
            )

        parent, parent_created = _find_or_create_parent(
            operator=operator,
            parent_first_name=parent_first_name,
            parent_last_name=parent_last_name,
            norm_phone=norm_phone,
            parent_email=str(payload.get('parent_email') or ''),
            island=island,
            city=city,
        )

        student_user = _create_optional_student_user(
            operator=operator,
            student_email=str(payload.get('student_email') or ''),
            parent_email=parent.email,
            student_first_name=student_first_name,
            student_last_name=student_last_name,
            island=island,
            city=city,
        )

        birth_year_raw = payload.get('birth_year')
        birth_year = None
        if birth_year_raw not in (None, ''):
            try:
                parsed_by = int(str(birth_year_raw).strip())
                if 1995 <= parsed_by <= timezone.localdate().year:
                    birth_year = parsed_by
            except (TypeError, ValueError):
                pass

        dedup_key = build_student_dedup_key(
            norm_phone,
            student_first_name,
            student_last_name,
            school_year,
        )

        # Résolution optionnelle des villes (origine / résidence actuelle) sans devinette automatique
        from apps.territories.models import City
        from apps.territories.scoping import can_manage_city, get_user_territorial_scope

        origin_city_obj = None
        origin_city_id = payload.get('origin_city_id') or payload.get('origin_city')
        if origin_city_id not in (None, ''):
            if str(origin_city_id).isdigit():
                origin_city_obj = City.objects.select_related('island').filter(pk=int(origin_city_id), is_active=True).first()
            else:
                norm_city_name = City.normalize_city_name(str(origin_city_id))
                origin_city_obj = City.objects.select_related('island').filter(normalized_name=norm_city_name, is_active=True).first()

        current_city_obj = None
        current_city_id = payload.get('current_city_id') or payload.get('current_city')
        if current_city_id not in (None, '') and str(current_city_id).isdigit():
            current_city_obj = City.objects.filter(pk=int(current_city_id), is_active=True).first()

        op_scope = get_user_territorial_scope(operator)
        if op_scope.is_manager and not op_scope.is_national:
            if origin_city_obj is None and op_scope.level == 'MUNICIPAL' and len(op_scope.city_ids) == 1:
                origin_city_obj = City.objects.filter(pk=next(iter(op_scope.city_ids))).first()
            if origin_city_obj is not None and not can_manage_city(operator, origin_city_obj.id):
                raise ValueError("Vous ne pouvez pas enregistrer un élève pour une ville hors de votre ressort territorial.")

        origin_verified = False
        reg_status = Student.RegistrationStatus.PENDING
        validated_by = None
        validated_at = None
        if origin_city_obj is not None and op_scope.is_manager and op_scope.can_validate_registrations:
            if op_scope.is_national or can_manage_city(operator, origin_city_obj.id):
                origin_verified = parse_bool(payload.get('verify_origin'), default=True)
                if origin_verified:
                    reg_status = Student.RegistrationStatus.VALIDATED
                    validated_by = operator
                    validated_at = timezone.now()

        student = Student.objects.create(
            first_name=student_first_name[:100],
            last_name=student_last_name[:100],
            birth_year=birth_year,
            school_level=school_level,
            grade=grade[:50],
            island=island,
            city=city[:100],
            origin_city=origin_city_obj,
            origin_verified=origin_verified,
            origin_verified_by=validated_by,
            origin_verified_at=validated_at,
            current_city=current_city_obj,
            registration_status=reg_status,
            validated_by=validated_by,
            validated_at=validated_at,
            student_user=student_user,
            school_name=str(payload.get('school_name') or '').strip()[:150],
            school_year=school_year,
            contact_phone_normalized=norm_phone,
            dedup_key=dedup_key,
            parent=parent,
            parental_consent_granted=parse_bool(payload.get('parental_consent_granted'), default=True),
            created_by=operator,
        )

        support_request = SupportRequest.objects.create(
            student=student,
            requested_by=parent,
            created_by=operator,
            intake_channel=channel,
            difficulties_description=difficulties,
            pedagogical_goals=str(payload.get('pedagogical_goals') or '').strip(),
            format_preference=format_pref,
            availabilities=str(payload.get('availabilities') or '').strip()[:255],
            urgency=urgency,
            coordinator_notes=str(payload.get('coordinator_notes') or '').strip(),
        )
        support_request.subjects.set(subjects)

    notifications_sent = False
    if send_welcome:
        from apps.accounts.views import ACTIVATION_EXPIRY_HOURS, issue_signed_activation_token

        notifications_sent = True
        if not parent.email_verified and not is_placeholder_email(parent.email):
            issue_signed_activation_token(
                parent,
                expiry_hours=ACTIVATION_EXPIRY_HOURS,
                notify_admin=False,
                require_password_setup=not parent.has_usable_password(),
            )
        if student_user is not None:
            issue_signed_activation_token(
                student_user,
                expiry_hours=ACTIVATION_EXPIRY_HOURS,
                notify_admin=False,
                require_password_setup=True,
            )
        send_support_request_confirmation(support_request)

    return IntakeResult(
        created=True,
        duplicate=False,
        student=student,
        support_request=support_request,
        parent_created=parent_created,
        notifications_sent=notifications_sent,
        student_account_created=student_user is not None,
    )


CSV_COLUMN_ALIASES = {
    'parent_full_name': 'parent_full_name',
    'nom_parent': 'parent_full_name',
    'parent_nom': 'parent_full_name',
    'parent_first_name': 'parent_first_name',
    'prenom_parent': 'parent_first_name',
    'parent_last_name': 'parent_last_name',
    'nom_famille_parent': 'parent_last_name',
    'parent_phone': 'parent_phone',
    'telephone': 'parent_phone',
    'tel': 'parent_phone',
    'phone': 'parent_phone',
    'parent_email': 'parent_email',
    'email': 'parent_email',
    'email_parent': 'parent_email',
    'student_first_name': 'student_first_name',
    'prenom_eleve': 'student_first_name',
    'eleve_prenom': 'student_first_name',
    'student_last_name': 'student_last_name',
    'nom_eleve': 'student_last_name',
    'eleve_nom': 'student_last_name',
    'student_email': 'student_email',
    'email_eleve': 'student_email',
    'eleve_email': 'student_email',
    'birth_year': 'birth_year',
    'annee_naissance': 'birth_year',
    'school_year': 'school_year',
    'annee_scolaire': 'school_year',
    'school_level': 'school_level',
    'niveau': 'school_level',
    'niveau_scolaire': 'school_level',
    'grade': 'grade',
    'classe': 'grade',
    'island': 'island',
    'ile': 'island',
    'city': 'city',
    'ville': 'city',
    'village': 'city',
    'school_name': 'school_name',
    'etablissement': 'school_name',
    'subjects': 'subjects_names',
    'matieres': 'subjects_names',
    'subjects_names': 'subjects_names',
    'urgency': 'urgency',
    'urgence': 'urgency',
    'format_preference': 'format_preference',
    'format': 'format_preference',
    'availabilities': 'availabilities',
    'disponibilites': 'availabilities',
    'difficulties_description': 'difficulties_description',
    'difficultes': 'difficulties_description',
    'pedagogical_goals': 'pedagogical_goals',
    'objectifs': 'pedagogical_goals',
    'parental_consent_granted': 'parental_consent_granted',
    'accord_parental': 'parental_consent_granted',
}


def parse_intake_csv(raw_bytes: bytes) -> list[dict[str, Any]]:
    text = raw_bytes.decode('utf-8-sig', errors='replace')
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        return []

    sample = '\n'.join(lines[:5])
    delimiter = ';' if sample.count(';') > sample.count(',') else ','
    reader = csv.DictReader(io.StringIO('\n'.join(lines)), delimiter=delimiter)

    rows: list[dict[str, Any]] = []
    for raw_row in reader:
        normalized_row: dict[str, Any] = {}
        for key, value in (raw_row or {}).items():
            if not key:
                continue
            norm_key = normalize_name_part(key).replace(' ', '_')
            mapped = CSV_COLUMN_ALIASES.get(norm_key, norm_key)
            normalized_row[mapped] = (value or '').strip()
        if any(str(v).strip() for v in normalized_row.values()):
            rows.append(normalized_row)
    return rows
