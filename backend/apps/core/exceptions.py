import re
from rest_framework import status
from rest_framework.exceptions import (
    AuthenticationFailed,
    NotAuthenticated,
    PermissionDenied,
    NotFound,
    Throttled,
    ParseError,
)
from rest_framework.response import Response
from rest_framework.views import exception_handler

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
    'subjects_ids': 'Matières',
    'subject': 'Matière',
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
}


def _translate_message(msg: str) -> str:
    text = str(msg).strip()
    if text in EXACT_TRANSLATIONS:
        return EXACT_TRANSLATIONS[text]

    # Motif générique "Invalid pk "6" - object does not exist."
    pk_match = re.match(r'^Invalid pk ["«]?(.+?)["»]? - object does not exist\.?$', text)
    if pk_match:
        return f"La référence sélectionnée ({pk_match.group(1)}) n'existe plus ou est invalide. Actualisez la page et réessayez."

    # Motif générique "Ensure this field has at least X characters."
    min_match = re.match(r'^Ensure this field has at least (\d+) characters\.?$', text)
    if min_match:
        return f"Ce champ doit contenir au moins {min_match.group(1)} caractères."

    # Motif générique "Ensure this field has no more than X characters."
    max_match = re.match(r'^Ensure this field has no more than (\d+) characters\.?$', text)
    if max_match:
        return f"Ce champ ne doit pas dépasser {max_match.group(1)} caractères."

    if 'already exists' in text.lower():
        return "Un enregistrement identique existe déjà."

    return text


def _translate_data(data):
    if isinstance(data, list):
        return [_translate_data(item) for item in data]
    if isinstance(data, dict):
        return {k: _translate_data(v) for k, v in data.items()}
    return _translate_message(data)


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)

    if response is None:
        return Response(
            {
                'detail': "Une erreur technique temporaire est survenue sur le serveur. Veuillez réessayer dans un instant.",
                'code': 'SERVER_ERROR',
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    if isinstance(exc, AuthenticationFailed):
        detail = _translate_message(response.data.get('detail', '')) if isinstance(response.data, dict) else ""
        return Response(
            {'detail': detail or "Adresse e-mail ou mot de passe incorrect."},
            status=response.status_code,
        )

    if isinstance(exc, NotAuthenticated):
        return Response(
            {'detail': "Veuillez vous connecter pour accéder à cette action."},
            status=response.status_code,
        )

    if isinstance(exc, PermissionDenied):
        raw_detail = response.data.get('detail') if isinstance(response.data, dict) else None
        msg = _translate_message(raw_detail) if raw_detail else "Action non autorisée."
        payload = dict(response.data) if isinstance(response.data, dict) else {}
        payload['detail'] = msg
        return Response(payload, status=response.status_code)

    if isinstance(exc, NotFound):
        return Response(
            {'detail': "L'élément demandé est introuvable ou a été supprimé."},
            status=response.status_code,
        )

    if isinstance(exc, Throttled):
        wait = int(getattr(exc, 'wait', 0) or 0)
        msg = (
            f"Trop de tentatives. Veuillez patienter {wait} seconde(s) avant de réessayer."
            if wait
            else "Trop de tentatives. Veuillez patienter quelques instants."
        )
        return Response({'detail': msg}, status=response.status_code)

    if isinstance(exc, ParseError):
        return Response(
            {'detail': "Les données envoyées sont mal formées. Vérifiez votre saisie et réessayez."},
            status=response.status_code,
        )

    translated = _translate_data(response.data)
    if isinstance(translated, dict) and 'detail' not in translated:
        summary_parts = []
        for field, val in translated.items():
            label = FIELD_LABELS_FR.get(field, field)
            if isinstance(val, list) and val:
                joined = ' '.join(str(x) for x in val)
                summary_parts.append(joined if field == 'non_field_errors' else f"{label} : {joined}")
            elif isinstance(val, str) and val:
                summary_parts.append(f"{label} : {val}")
        if summary_parts:
            translated['detail'] = ' — '.join(summary_parts)

    response.data = translated
    return response
