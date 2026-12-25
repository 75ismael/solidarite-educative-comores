import logging
import re
import uuid

from rest_framework import status
from rest_framework.exceptions import (
    AuthenticationFailed,
    MethodNotAllowed,
    NotAuthenticated,
    NotFound,
    ParseError,
    PermissionDenied,
    Throttled,
    UnsupportedMediaType,
)
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger('django.request')

# Traduction des libellés de champs les plus courants vers du français clair
FIELD_LABELS_FR = {
    'email': 'Adresse e-mail',
    'password': 'Mot de passe',
    'new_password': 'Nouveau mot de passe',
    'first_name': 'Prénom',
    'last_name': 'Nom',
    'phone': 'Téléphone',
    'island': 'Île',
    'city': 'Ville',
    'role': 'Rôle',
    'gender': 'Sexe',
    'birth_date': 'Date de naissance',
    'subjects_ids': 'Matières',
    'subject': 'Matière',
    'mission': 'Mission',
    'availabilities': 'Disponibilités',
    'difficulties_description': 'Description des besoins',
    'pedagogical_goals': 'Objectifs pédagogiques',
    'grade': 'Classe',
    'birth_year': 'Année de naissance',
    'school_level': 'Niveau scolaire',
    'title': 'Titre',
    'excerpt': 'Résumé',
    'content': 'Contenu',
    'description': 'Description',
    'expected_commitment': 'Engagement attendu',
    'amount': 'Montant',
    'currency': 'Devise',
    'received_at': 'Date de réception',
    'spent_at': 'Date de dépense',
    'donor_name': 'Nom du donateur',
    'donor_email': 'E-mail du donateur',
    'name': 'Nom',
    'message': 'Message',
    'question': 'Question',
    'answer': 'Réponse',
    'slug': 'Identifiant URL',
    'scheduled_date': 'Date programmée',
    'fixed_month': 'Mois',
    'fixed_day': 'Jour',
    'non_field_errors': 'Erreur',
}

EXACT_TRANSLATIONS = {
    'No active account found with the given credentials': (
        "Adresse e-mail ou mot de passe incorrect. Vérifiez vos identifiants ou cliquez sur « Mot de passe oublié ? »."
    ),
    'Authentication credentials were not provided.': (
        "Votre session n'est pas active. Veuillez vous reconnecter."
    ),
    'Given token not valid for any token type': (
        "Votre session a expiré. Veuillez vous reconnecter."
    ),
    'You do not have permission to perform this action.': (
        "Vous n'avez pas les autorisations nécessaires pour effectuer cette action."
    ),
    'Not found.': "L'élément demandé est introuvable.",
    'A user with that username already exists.': (
        "Un compte existe déjà avec cet identifiant."
    ),
    'user with this email address already exists.': (
        "Un compte existe déjà avec cette adresse e-mail. Veuillez vous connecter ou réinitialiser votre mot de passe."
    ),
    'user with this Adresse e-mail already exists.': (
        "Un compte existe déjà avec cette adresse e-mail. Veuillez vous connecter ou réinitialiser votre mot de passe."
    ),
    'This field is required.': 'Ce champ est obligatoire.',
    'This field may not be blank.': 'Ce champ ne peut pas être vide.',
    'This field may not be null.': 'Ce champ est obligatoire.',
    'Enter a valid email address.': 'Veuillez saisir une adresse e-mail valide.',
    'Enter a valid URL.': 'Veuillez saisir une adresse URL valide (ex: https://...).',
    'Enter a valid date.': 'Veuillez saisir une date valide (AAAA-MM-JJ).',
    'A valid integer is required.': 'Veuillez saisir un nombre entier valide.',
    'A valid number is required.': 'Veuillez saisir un nombre valide.',
    'Must be a valid boolean.': 'Veuillez choisir Oui ou Non.',
    'Not a valid string.': 'Veuillez saisir un texte valide.',
}


def _generate_error_ref() -> str:
    return f"ERR-{uuid.uuid4().hex[:8].upper()}"


def _translate_message(msg: str) -> str:
    text = str(msg).strip()
    if text in EXACT_TRANSLATIONS:
        return EXACT_TRANSLATIONS[text]

    pk_match = re.match(r'^Invalid pk ["«]?(.+?)["»]? - object does not exist\.?$', text)
    if pk_match:
        return f"La référence sélectionnée ({pk_match.group(1)}) n'existe plus ou est invalide. Actualisez la page et réessayez."

    min_match = re.match(r'^Ensure this field has at least (\d+) characters\.?$', text)
    if min_match:
        return f"Ce champ doit contenir au moins {min_match.group(1)} caractères."

    max_match = re.match(r'^Ensure this field has no more than (\d+) characters\.?$', text)
    if max_match:
        return f"Ce champ ne doit pas dépasser {max_match.group(1)} caractères."

    min_val = re.match(r'^Ensure this value is greater than or equal to ([^.]+)\.?$', text)
    if min_val:
        return f"La valeur doit être supérieure ou égale à {min_val.group(1)}."

    max_val = re.match(r'^Ensure this value is less than or equal to ([^.]+)\.?$', text)
    if max_val:
        return f"La valeur doit être inférieure ou égale à {max_val.group(1)}."

    choice_match = re.match(r'^"(.+?)" is not a valid choice\.?$', text)
    if choice_match:
        return f"La valeur « {choice_match.group(1)} » n'est pas un choix valide."

    if text.startswith('Date has wrong format.'):
        return 'Format de date invalide (attendu : AAAA-MM-JJ).'

    if text.startswith('Datetime has wrong format.'):
        return 'Format de date et heure invalide.'

    if 'already exists' in text.lower():
        return "Un enregistrement identique existe déjà."

    return text


def _translate_data(data):
    if isinstance(data, list):
        return [_translate_data(item) for item in data]
    if isinstance(data, dict):
        return {k: _translate_data(v) for k, v in data.items()}
    return _translate_message(data)


def _status_to_code(http_status: int) -> str:
    return {
        400: 'VALIDATION_ERROR',
        401: 'NOT_AUTHENTICATED',
        403: 'PERMISSION_DENIED',
        404: 'NOT_FOUND',
        405: 'METHOD_NOT_ALLOWED',
        413: 'PAYLOAD_TOO_LARGE',
        415: 'UNSUPPORTED_MEDIA_TYPE',
        429: 'RATE_LIMITED',
    }.get(http_status, 'SERVER_ERROR' if http_status >= 500 else 'API_ERROR')


def _build_structured_errors(translated_dict: dict) -> tuple[list[dict], str]:
    errors = []
    summary_parts = []
    for field, val in translated_dict.items():
        if field in ('detail', 'code', 'status', 'reference_id', 'errors'):
            continue
        label = FIELD_LABELS_FR.get(field, field)
        if isinstance(val, list) and val:
            joined = ' '.join(str(x) for x in val)
            errors.append({'field': field, 'label': label, 'message': joined})
            summary_parts.append(joined if field in ('non_field_errors', 'detail') else f"{label} : {joined}")
        elif isinstance(val, str) and val:
            errors.append({'field': field, 'label': label, 'message': val})
            summary_parts.append(val if field == 'non_field_errors' else f"{label} : {val}")
    return errors, ' — '.join(summary_parts)


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    request = context.get('request') if isinstance(context, dict) else None

    if response is None:
        reference_id = _generate_error_ref()
        logger.exception(
            "Erreur serveur non gérée [%s] sur %s %s",
            reference_id,
            getattr(request, 'method', '?'),
            getattr(request, 'path', '?'),
            exc_info=exc,
        )
        return Response(
            {
                'detail': "Une erreur technique temporaire est survenue sur le serveur. Veuillez réessayer dans un instant.",
                'code': 'SERVER_ERROR',
                'status': status.HTTP_500_INTERNAL_SERVER_ERROR,
                'reference_id': reference_id,
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, AuthenticationFailed):
        detail = _translate_message(response.data.get('detail', '')) if isinstance(response.data, dict) else ""
        return Response(
            {
                'detail': detail or "Adresse e-mail ou mot de passe incorrect.",
                'code': 'AUTHENTICATION_FAILED',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    if isinstance(exc, NotAuthenticated):
        return Response(
            {
                'detail': "Veuillez vous connecter pour accéder à cette action.",
                'code': 'NOT_AUTHENTICATED',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    if isinstance(exc, PermissionDenied):
        raw_detail = response.data.get('detail') if isinstance(response.data, dict) else None
        msg = _translate_message(raw_detail) if raw_detail else "Action non autorisée."
        payload = dict(response.data) if isinstance(response.data, dict) else {}
        payload['detail'] = msg
        payload.setdefault('code', 'PERMISSION_DENIED')
        payload['status'] = response.status_code
        return Response(payload, status=response.status_code)

    if isinstance(exc, NotFound):
        return Response(
            {
                'detail': "L'élément demandé est introuvable ou a été supprimé.",
                'code': 'NOT_FOUND',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    if isinstance(exc, MethodNotAllowed):
        return Response(
            {
                'detail': "Cette action n'est pas autorisée sur cette ressource.",
                'code': 'METHOD_NOT_ALLOWED',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    if isinstance(exc, UnsupportedMediaType):
        return Response(
            {
                'detail': "Le format des données ou du fichier envoyé n'est pas pris en charge.",
                'code': 'UNSUPPORTED_MEDIA_TYPE',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    if isinstance(exc, Throttled):
        wait = int(getattr(exc, 'wait', 0) or 0)
        msg = (
            f"Trop de tentatives. Veuillez patienter {wait} seconde(s) avant de réessayer."
            if wait
            else "Trop de tentatives. Veuillez patienter quelques instants."
        )
        return Response(
            {
                'detail': msg,
                'code': 'RATE_LIMITED',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    if isinstance(exc, ParseError):
        return Response(
            {
                'detail': "Les données envoyées sont mal formées. Vérifiez votre saisie et réessayez.",
                'code': 'PARSE_ERROR',
                'status': response.status_code,
            },
            status=response.status_code,
        )

    translated = _translate_data(response.data)
    if isinstance(translated, list):
        summary = ' — '.join(str(item) for item in translated if item)
        response.data = {
            'detail': summary or 'Les données saisies sont invalides.',
            'code': _status_to_code(response.status_code),
            'status': response.status_code,
            'errors': [{'field': 'non_field_errors', 'label': 'Erreur', 'message': str(item)} for item in translated],
        }
        return response

    if isinstance(translated, dict):
        errors_list, summary = _build_structured_errors(translated)
        if 'detail' not in translated:
            translated['detail'] = summary or 'Veuillez vérifier les informations saisies.'
        translated.setdefault('code', _status_to_code(response.status_code))
        translated['status'] = response.status_code
        if errors_list:
            translated['errors'] = errors_list

    response.data = translated
    return response
