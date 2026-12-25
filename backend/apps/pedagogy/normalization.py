"""
Helpers purs de normalisation (téléphone, nom/prénom, année scolaire) et calcul de clé
de dédoublonnage pour les dossiers Famille & Élève.
"""
from __future__ import annotations

import re
import unicodedata
from typing import Any

from django.utils import timezone

PLACEHOLDER_EMAIL_DOMAIN = 'sans-email.jementore.local'


def is_placeholder_email(email: str | None) -> bool:
    return bool(email and email.strip().lower().endswith(f'@{PLACEHOLDER_EMAIL_DOMAIN}'))


def default_school_year(ref_date=None) -> str:
    """Calcule l'année scolaire courante (ex: 2026-2027 à partir de septembre)."""
    dt = ref_date or timezone.localdate()
    start_year = dt.year if dt.month >= 9 else dt.year - 1
    return f'{start_year}-{start_year + 1}'


def normalize_school_year(raw_year: Any, ref_date=None) -> str:
    text = str(raw_year or '').strip()
    if not text:
        return default_school_year(ref_date=ref_date)
    cleaned = re.sub(r'\s*[/–—-]\s*', '-', text)
    m = re.match(r'^(\d{4})-(\d{2,4})$', cleaned)
    if m:
        start = int(m.group(1))
        end_raw = m.group(2)
        end = int(f'{str(start)[:2]}{end_raw}') if len(end_raw) == 2 else int(end_raw)
        return f'{start}-{end}'
    return cleaned[:20]


def normalize_phone(raw_phone: Any) -> str:
    """Normalise les numéros comoriens, français et internationaux pour un dédoublonnage fiable."""
    text = str(raw_phone or '').strip()
    if not text:
        return ''

    has_plus = text.startswith('+')
    digits = re.sub(r'\D', '', text)
    if not digits:
        return ''

    if digits.startswith('00') and len(digits) > 4:
        digits = digits[2:]
        has_plus = True

    if has_plus:
        return f'+{digits}'[:32]

    # Numéro local comorien à 7 chiffres (3xx, 4xx, 7xx) -> +269...
    if len(digits) == 7 and digits[0] in {'3', '4', '7'}:
        return f'+269{digits}'

    # Numéro comorien sans '+' (269 + 7 chiffres)
    if len(digits) == 10 and digits.startswith('269'):
        return f'+{digits}'

    # Numéro français local à 10 chiffres (06..., 07..., 01..) -> +33...
    if len(digits) == 10 and digits.startswith('0') and digits[1] != '0':
        return f'+33{digits[1:]}'

    # Numéro français sans '+' (33 + 9 chiffres)
    if len(digits) == 11 and digits.startswith('33'):
        return f'+{digits}'

    return f'+{digits}' if len(digits) >= 8 else digits


def normalize_name_part(value: Any) -> str:
    """Supprime les accents, passe en minuscules et réduit les espaces."""
    raw = str(value or '').strip()
    if not raw:
        return ''
    decomposed = unicodedata.normalize('NFKD', raw)
    stripped = ''.join(ch for ch in decomposed if not unicodedata.combining(ch))
    cleaned = re.sub(r'[^a-z0-9\s\'-]', ' ', stripped.lower())
    return ' '.join(cleaned.split())


def build_student_dedup_key(
    phone: Any,
    first_name: Any,
    last_name: Any,
    school_year: Any = None,
) -> str:
    norm_phone = normalize_phone(phone)
    norm_first = normalize_name_part(first_name)
    norm_last = normalize_name_part(last_name)
    norm_year = normalize_school_year(school_year)
    if not (norm_phone and norm_first and norm_last and norm_year):
        return ''
    return f'{norm_phone}|{norm_last}|{norm_first}|{norm_year}'[:255]
