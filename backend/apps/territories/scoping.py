from __future__ import annotations

from dataclasses import dataclass, field
from django.db.models import Q, QuerySet
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import City, Island, Office, OfficeUser, TerritorialReport


@dataclass
class TerritorialScope:
    level: str  # 'NATIONAL' | 'ISLAND' | 'MUNICIPAL' | 'USER' | 'NONE'
    is_national: bool = False
    is_manager: bool = False
    island_ids: set[int] = field(default_factory=set)
    city_ids: set[int] = field(default_factory=set)
    office_ids: set[int] = field(default_factory=set)
    primary_office: Office | None = None
    assignments: list[OfficeUser] = field(default_factory=list)
    can_validate_registrations: bool = False
    can_manage_municipal_offices: bool = False
    can_assign_mentors: bool = False
    can_authorize_cross_territory: bool = False
    can_view_reports: bool = False
    can_submit_reports: bool = False
    can_manage_staff: bool = False

    def to_dict(self) -> dict:
        office_data = None
        island_name = ''
        island_code = ''
        city_name = ''
        if self.primary_office is not None:
            eff_island = self.primary_office.effective_island
            island_name = eff_island.name if eff_island else ''
            island_code = eff_island.code if eff_island else ''
            city_name = self.primary_office.city.name if self.primary_office.city_id else ''
            office_data = {
                'id': self.primary_office.id,
                'code': self.primary_office.code,
                'name': self.primary_office.name,
                'office_type': self.primary_office.office_type,
                'island_id': eff_island.id if eff_island else None,
                'island_code': island_code,
                'island_name': island_name,
                'city_id': self.primary_office.city_id,
                'city_name': city_name,
            }
        return {
            'level': self.level,
            'is_national': self.is_national,
            'is_manager': self.is_manager,
            'island_ids': sorted(self.island_ids),
            'city_ids': sorted(self.city_ids),
            'office_ids': sorted(self.office_ids),
            'primary_office': office_data,
            'island_name': island_name,
            'island_code': island_code,
            'city_name': city_name,
            'permissions': {
                'can_validate_registrations': self.can_validate_registrations,
                'can_manage_municipal_offices': self.can_manage_municipal_offices,
                'can_assign_mentors': self.can_assign_mentors,
                'can_authorize_cross_territory': self.can_authorize_cross_territory,
                'can_view_reports': self.can_view_reports,
                'can_submit_reports': self.can_submit_reports,
                'can_manage_staff': self.can_manage_staff,
            },
        }


def get_user_territorial_scope(user) -> TerritorialScope:
    if not user or not getattr(user, 'is_authenticated', False):
        return TerritorialScope(level='NONE')

    role = getattr(user, 'role', '')
    if getattr(user, 'is_superuser', False) or role in ('ADMIN', 'TECH'):
        return TerritorialScope(
            level='NATIONAL',
            is_national=True,
            is_manager=True,
            can_validate_registrations=True,
            can_manage_municipal_offices=True,
            can_assign_mentors=True,
            can_authorize_cross_territory=True,
            can_view_reports=True,
            can_submit_reports=True,
            can_manage_staff=True,
        )

    active_assignments = list(
        OfficeUser.objects.select_related('office__island', 'office__city__island')
        .filter(user=user, is_active=True, office__is_active=True)
        .order_by('office__office_type', 'id')
    )

    # Compatibilité avec les coordinateurs nationaux historiques sans rattachement à un bureau
    if role == 'COORDINATOR' and not active_assignments:
        return TerritorialScope(
            level='NATIONAL',
            is_national=True,
            is_manager=True,
            can_validate_registrations=True,
            can_manage_municipal_offices=False,
            can_assign_mentors=True,
            can_authorize_cross_territory=True,
            can_view_reports=True,
            can_submit_reports=True,
            can_manage_staff=False,
        )

    if role in ('ISLAND_MANAGER', 'CITY_MANAGER') or (role == 'COORDINATOR' and active_assignments):
        island_ids: set[int] = set()
        city_ids: set[int] = set()
        office_ids: set[int] = set()
        for a in active_assignments:
            office_ids.add(a.office_id)
            if a.office.office_type == Office.OfficeType.ISLAND and a.office.island_id:
                island_ids.add(a.office.island_id)
            elif a.office.office_type == Office.OfficeType.MUNICIPAL and a.office.city_id:
                city_ids.add(a.office.city_id)

        if role == 'ISLAND_MANAGER' or (island_ids and not city_ids):
            level = 'ISLAND'
        else:
            level = 'MUNICIPAL'

        return TerritorialScope(
            level=level,
            is_national=False,
            is_manager=bool(active_assignments),
            island_ids=island_ids,
            city_ids=city_ids,
            office_ids=office_ids,
            primary_office=active_assignments[0].office if active_assignments else None,
            assignments=active_assignments,
            can_validate_registrations=any(a.can_validate_registrations for a in active_assignments),
            can_manage_municipal_offices=any(a.can_manage_municipal_offices for a in active_assignments),
            can_assign_mentors=any(a.can_assign_mentors for a in active_assignments),
            can_authorize_cross_territory=any(a.can_authorize_cross_territory for a in active_assignments),
            can_view_reports=any(a.can_view_reports for a in active_assignments),
            can_submit_reports=any(a.can_submit_reports for a in active_assignments),
            can_manage_staff=any(a.can_manage_staff for a in active_assignments),
        )

    return TerritorialScope(level='USER', is_national=False, is_manager=False)


def _student_origin_q(scope: TerritorialScope, prefix: str = '') -> Q | None:
    """
    Construit le filtre ORM basé STRICTEMENT sur `origin_city` (et `origin_verified`).
    Ne se base jamais sur la résidence actuelle (`city` / `island`).
    """
    if scope.is_national:
        return Q()

    origin_city_field = f'{prefix}origin_city_id'
    origin_island_field = f'{prefix}origin_city__island_id'
    origin_verified_field = f'{prefix}origin_verified'
    reg_status_field = f'{prefix}registration_status'

    clauses = []
    if scope.city_ids:
        city_q = Q(**{f'{origin_city_field}__in': scope.city_ids})
        if scope.can_validate_registrations:
            city_q &= (Q(**{origin_verified_field: True}) | Q(**{reg_status_field: 'PENDING'}))
        else:
            city_q &= Q(**{origin_verified_field: True})
        clauses.append(city_q)

    if scope.island_ids:
        island_q = Q(**{f'{origin_island_field}__in': scope.island_ids})
        if scope.can_validate_registrations:
            island_q &= (Q(**{origin_verified_field: True}) | Q(**{reg_status_field: 'PENDING'}))
        else:
            island_q &= Q(**{origin_verified_field: True})
        clauses.append(island_q)

    if not clauses:
        return None

    combined = clauses[0]
    for extra in clauses[1:]:
        combined |= extra
    return combined


def _mentor_origin_q(scope: TerritorialScope, prefix: str = '') -> Q | None:
    """Filtre ORM pour les mentors basé STRICTEMENT sur `origin_city`."""
    if scope.is_national:
        return Q()

    origin_city_field = f'{prefix}origin_city_id'
    origin_island_field = f'{prefix}origin_city__island_id'
    origin_verified_field = f'{prefix}origin_verified'
    verif_status_field = f'{prefix}verification_status'

    clauses = []
    if scope.city_ids:
        city_q = Q(**{f'{origin_city_field}__in': scope.city_ids})
        if scope.can_validate_registrations:
            city_q &= (Q(**{origin_verified_field: True}) | Q(**{verif_status_field: 'PENDING'}))
        else:
            city_q &= Q(**{origin_verified_field: True})
        clauses.append(city_q)

    if scope.island_ids:
        island_q = Q(**{f'{origin_island_field}__in': scope.island_ids})
        if scope.can_validate_registrations:
            island_q &= (Q(**{origin_verified_field: True}) | Q(**{verif_status_field: 'PENDING'}))
        else:
            island_q &= Q(**{origin_verified_field: True})
        clauses.append(island_q)

    if not clauses:
        return None

    combined = clauses[0]
    for extra in clauses[1:]:
        combined |= extra
    return combined


def scope_students_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    if getattr(user, 'role', '') == 'SAFEGUARDING_OFFICER':
        return qs

    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        q = _student_origin_q(scope)
        return qs.filter(q).distinct() if q is not None else qs.none()
    if user.role == 'VOLUNTEER':
        return qs.filter(Q(pairings__volunteer=user) | Q(created_by=user)).distinct()
    if user.role == 'STUDENT':
        return qs.filter(Q(student_user=user) | Q(parent=user)).distinct()
    return qs.filter(parent=user)


def scope_support_requests_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        q = _student_origin_q(scope, prefix='student__')
        return qs.filter(q).distinct() if q is not None else qs.none()
    if user.role == 'STUDENT':
        return qs.filter(Q(student__student_user=user) | Q(requested_by=user)).distinct()
    return qs.filter(Q(requested_by=user) | Q(created_by=user) | Q(student__parent=user)).distinct()


def scope_volunteer_profiles_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        q = _mentor_origin_q(scope)
        return qs.filter(q).distinct() if q is not None else qs.none()
    if user.role == 'VOLUNTEER':
        return qs.filter(user=user)
    return qs.none()


def scope_pairings_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        q = _student_origin_q(scope, prefix='student__')
        return qs.filter(q).distinct() if q is not None else qs.none()
    if user.role == 'VOLUNTEER':
        return qs.filter(volunteer=user)
    if user.role == 'STUDENT':
        return qs.filter(Q(student__student_user=user) | Q(student__parent=user)).distinct()
    if user.role in ('PARENT', 'TEACHER'):
        return qs.filter(student__parent=user)
    return qs.none()


def scope_sessions_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        q = _student_origin_q(scope, prefix='pairing__student__')
        return qs.filter(q).distinct() if q is not None else qs.none()
    if user.role == 'VOLUNTEER':
        return qs.filter(pairing__volunteer=user)
    if user.role == 'STUDENT':
        return qs.filter(Q(pairing__student__student_user=user) | Q(pairing__student__parent=user)).distinct()
    if user.role in ('PARENT', 'TEACHER'):
        return qs.filter(pairing__student__parent=user)
    return qs.none()


def scope_alerts_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    if user.role == 'SAFEGUARDING_OFFICER':
        return qs
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        q_stu = _student_origin_q(scope, prefix='student__')
        q_pair = _student_origin_q(scope, prefix='pairing__student__')
        if q_stu is None or q_pair is None:
            return qs.none()
        return qs.filter(q_stu | q_pair).distinct()
    return qs.none()


def scope_offices_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level == 'ISLAND':
        return qs.filter(
            Q(id__in=scope.office_ids)
            | Q(office_type=Office.OfficeType.MUNICIPAL, city__island_id__in=scope.island_ids)
        ).distinct()
    if scope.level == 'MUNICIPAL':
        return qs.filter(id__in=scope.office_ids).distinct()
    return qs.none()


def scope_reports_queryset(user, qs: QuerySet) -> QuerySet:
    if not user or not getattr(user, 'is_authenticated', False):
        return qs.none()
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return qs
    if scope.level == 'ISLAND':
        return qs.filter(
            Q(office_id__in=scope.office_ids)
            | Q(recipient_office_id__in=scope.office_ids)
            | Q(office__city__island_id__in=scope.island_ids)
        ).distinct()
    if scope.level == 'MUNICIPAL':
        return qs.filter(office_id__in=scope.office_ids).distinct()
    return qs.none()


def can_manage_city(user, city_id: int | None) -> bool:
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return True
    if not city_id:
        return False
    if scope.level == 'MUNICIPAL':
        return city_id in scope.city_ids
    if scope.level == 'ISLAND':
        return City.objects.filter(id=city_id, island_id__in=scope.island_ids).exists()
    return False


def can_manage_island(user, island_id: int | None) -> bool:
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return True
    if not island_id:
        return False
    return scope.level == 'ISLAND' and island_id in scope.island_ids


def parse_positive_int_param(raw_value, param_name: str) -> int | None:
    if raw_value is None or str(raw_value).strip() == '':
        return None
    text = str(raw_value).strip()
    if not text.isdigit() or int(text) <= 0:
        raise ValidationError({param_name: f"Le paramètre '{param_name}' doit être un identifiant entier positif."})
    return int(text)


def validate_territorial_query_params(
    request,
    qs: QuerySet,
    *,
    island_field: str | None = 'origin_city__island_id',
    city_field: str | None = 'origin_city_id',
    unassigned_prefix: str | None = None,
) -> QuerySet:
    """
    Valide strictement les filtres query `island_id`, `city_id` et `unassigned` sur n'importe quel endpoint.
    Lève systématiquement PermissionDenied (HTTP 403) en cas de tentative hors ressort territorial,
    et ValidationError (HTTP 400) si l'identifiant est malformé (jamais de HTTP 500).
    """
    scope = get_user_territorial_scope(request.user)
    island_id = parse_positive_int_param(request.query_params.get('island_id'), 'island_id')
    city_id = parse_positive_int_param(request.query_params.get('city_id'), 'city_id')
    unassigned = request.query_params.get('unassigned') in ('1', 'true', 'True')

    if island_id is not None:
        if not scope.is_national:
            if scope.level != 'ISLAND':
                raise PermissionDenied("Vous n'êtes pas autorisé à filtrer par île.")
            if island_id not in scope.island_ids:
                raise PermissionDenied("Accès refusé aux données d'une autre île.")
        if island_field:
            qs = qs.filter(**{island_field: island_id})

    if city_id is not None:
        if not scope.is_national:
            if scope.level == 'MUNICIPAL':
                if city_id not in scope.city_ids:
                    raise PermissionDenied("Un bureau municipal ne peut pas consulter une autre ville.")
            elif scope.level == 'ISLAND':
                if not can_manage_city(request.user, city_id):
                    raise PermissionDenied("Cette ville ne relève pas de votre île.")
            else:
                raise PermissionDenied("Vous n'êtes pas autorisé à filtrer par ville.")
        if city_field:
            qs = qs.filter(**{city_field: city_id})

    if unassigned:
        if not scope.is_national:
            raise PermissionDenied("Seul l'administrateur national consulte les dossiers sans origine rattachée.")
        if unassigned_prefix is not None:
            qs = qs.filter(
                Q(**{f'{unassigned_prefix}origin_city__isnull': True})
                | Q(**{f'{unassigned_prefix}origin_verified': False})
            )

    return qs


def evaluate_pairing_territory(
    user,
    student,
    volunteer_user,
    cross_territory_reason: str = '',
) -> tuple[bool, str, str, bool]:
    """
    Évalue si l'utilisateur est autorisé à affecter `volunteer_user` à `student`.
    Retourne `(allowed, error_message, assignment_scope, is_cross_territory)`.
    """
    scope = get_user_territorial_scope(user)
    if not scope.is_manager or not scope.can_assign_mentors:
        return False, "Vous n'êtes pas habilité à affecter un mentor.", 'UNSPECIFIED', False

    # Vérifier que l'élève appartient au périmètre de l'opérateur
    if not scope.is_national:
        if not student.origin_city_id or not can_manage_city(user, student.origin_city_id):
            return False, "Cet élève ne relève pas de votre ressort territorial.", 'UNSPECIFIED', False

    student_city = student.origin_city if student.origin_verified else None
    mentor_profile = getattr(volunteer_user, 'volunteer_profile', None)
    mentor_city = (
        mentor_profile.origin_city
        if (mentor_profile and mentor_profile.origin_verified and mentor_profile.origin_city_id)
        else None
    )

    if not student_city or not mentor_city:
        if scope.is_national:
            return True, '', 'UNSPECIFIED', False
        # Un responsable local peut affecter un mentor dont l'origine est dans sa ville/île,
        # sinon une affectation avec origine non rattachée nécessite le niveau national.
        if student_city and not mentor_city:
            return (
                False,
                "Ce mentor n'a pas encore de ville d'origine vérifiée. Seul l'administrateur national peut l'affecter.",
                'UNSPECIFIED',
                True,
            )
        return True, '', 'UNSPECIFIED', False

    if student_city.id == mentor_city.id:
        return True, '', 'SAME_CITY', False

    if student_city.island_id == mentor_city.island_id:
        # Affectation intercommunale (même île, villes différentes)
        if scope.is_national:
            return True, '', 'INTERCOMMUNAL', True
        if scope.level == 'ISLAND' and student_city.island_id in scope.island_ids:
            if not (cross_territory_reason or '').strip():
                return (
                    False,
                    "Veuillez indiquer le motif de cette affectation intercommunale.",
                    'INTERCOMMUNAL',
                    True,
                )
            return True, '', 'INTERCOMMUNAL', True
        if scope.level == 'MUNICIPAL' and scope.can_authorize_cross_territory:
            if not (cross_territory_reason or '').strip():
                return (
                    False,
                    "Veuillez indiquer le motif de cette affectation intercommunale.",
                    'INTERCOMMUNAL',
                    True,
                )
            return True, '', 'INTERCOMMUNAL', True
        return (
            False,
            "Affectation intercommunale non autorisée pour votre bureau municipal.",
            'INTERCOMMUNAL',
            True,
        )

    # Affectation interinsulaire (îles différentes)
    if scope.is_national or scope.can_authorize_cross_territory:
        if not scope.is_national and not (cross_territory_reason or '').strip():
            return (
                False,
                "Veuillez indiquer le motif de cette affectation interinsulaire.",
                'INTERISLAND',
                True,
            )
        return True, '', 'INTERISLAND', True

    return (
        False,
        "Affectation interinsulaire non autorisée pour votre niveau territorial.",
        'INTERISLAND',
        True,
    )


def record_mentor_residence_change_if_paired(
    user,
    request=None,
    old_summary: str = '',
    new_summary: str = '',
) -> bool:
    """
    Lorsque la résidence actuelle d'un mentor change alors qu'il possède au moins un binôme actif,
    crée une alerte de suivi informative pour la coordination (sans bloquer la mise à jour)
    et enregistre une trace d'audit.
    """
    if not user or getattr(user, 'role', '') != 'VOLUNTEER':
        return False

    from apps.admin_dashboard.services import record_admin_audit
    from apps.matching.models import Pairing
    from apps.safeguarding.models import Alert

    active_pairings = list(
        Pairing.objects.filter(volunteer=user, status=Pairing.Status.ACTIVE)
        .select_related('student')
    )
    if not active_pairings:
        return False

    old_label = old_summary.strip() or 'Non précisée'
    new_label = new_summary.strip() or 'Non précisée'
    full_name = user.get_full_name() or user.username

    for pairing in active_pairings:
        Alert.objects.create(
            alert_type=Alert.AlertType.OTHER,
            severity=Alert.Severity.INFO,
            pairing=pairing,
            student=pairing.student,
            title=f"Changement de résidence du mentor : {full_name}",
            description=(
                f"Le mentor a mis à jour sa résidence actuelle ({old_label} -> {new_label}). "
                "Son rattachement territorial d'origine et les droits du dossier restent inchangés."
            ),
        )

    if request is not None:
        record_admin_audit(
            request,
            action='territory.mentor_residence_changed',
            target=f'user:#{user.id}',
            status='OK',
            details=f'{old_label} -> {new_label} (active_pairings={len(active_pairings)})',
        )
    return True
