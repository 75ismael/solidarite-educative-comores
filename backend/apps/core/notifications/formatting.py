"""
Utilitaires purs de formatage pour les messages de notification.
"""
from __future__ import annotations

from django.utils import timezone


def clean_subject(value, max_length: int = 200) -> str:
    """Un objet ou titre de notification ne doit jamais contenir de retour à la ligne."""
    return ' '.join(str(value or '').split())[:max_length]


def format_datetime(dt) -> str:
    """Date/heure au fuseau local (évite l'affichage en UTC)."""
    if dt is None:
        return ''
    if timezone.is_aware(dt):
        dt = timezone.localtime(dt)
    return dt.strftime('%d/%m/%Y à %H:%M')


def pluralize_fr(n, word: str) -> str:
    n = int(n)
    return f"{n} {word}{'s' if n > 1 else ''}"


def format_mission_zone(mission) -> str:
    island = getattr(mission, 'island', '') or ''
    city = getattr(mission, 'city', '') or ''
    return f"{island} ({city})".strip() if city else island


def format_student_code(pairing) -> str:
    student = getattr(pairing, 'student', None)
    if not student:
        return 'Élève'
    return f"{student.full_name} ({student.anonymous_code})"
