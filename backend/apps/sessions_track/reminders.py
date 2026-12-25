"""
Rappels automatiques des séances de tutorat :
1. Rappel le jour même au bénévole (« Vous avez cours aujourd'hui avec ... »)
2. Rappel post-séance une fois le cours terminé sans compte rendu (« N'oubliez pas l'évaluation et le carnet de liaison »)
"""
from __future__ import annotations

from datetime import timedelta
import logging

from django.utils import timezone

from apps.core.emails import (
    send_post_session_evaluation_reminder_email,
    send_session_today_reminder_email,
)
from .models import TutoringSession

logger = logging.getLogger('notifications')


def run_session_reminders(now=None, *, dry_run: bool = False) -> dict:
    """
    Parcourt les séances planifiées et déclenche de manière idempotente :
    - le rappel du jour J (pour les séances du jour non encore terminées)
    - le rappel post-séance (pour les séances terminées depuis >= end_time et sans évaluation)
    """
    current_time = now or timezone.now()
    local_now = timezone.localtime(current_time) if timezone.is_aware(current_time) else current_time
    today_date = local_now.date()

    scheduled_qs = (
        TutoringSession.objects.filter(status=TutoringSession.Status.SCHEDULED)
        .select_related('pairing__student', 'pairing__volunteer', 'pairing__subject')
        .prefetch_related('report')
    )

    day_reminders_sent = 0
    post_reminders_sent = 0

    for session in scheduled_qs:
        scheduled_local = (
            timezone.localtime(session.scheduled_at)
            if timezone.is_aware(session.scheduled_at)
            else session.scheduled_at
        )
        duration = int(session.duration_minutes or 90)
        end_time = session.scheduled_at + timedelta(minutes=duration)

        has_report = hasattr(session, 'report')

        # 1. Cours terminé et toujours pas d'évaluation -> rappel évaluation + carnet de liaison
        if end_time <= current_time and not has_report and session.post_session_reminder_sent_at is None:
            if dry_run:
                post_reminders_sent += 1
            elif send_post_session_evaluation_reminder_email(session):
                session.post_session_reminder_sent_at = current_time
                session.save(update_fields=['post_session_reminder_sent_at'])
                post_reminders_sent += 1
            continue

        # 2. Cours prévu aujourd'hui (et pas encore terminé) -> rappel "vous avez cours aujourd'hui"
        if (
            scheduled_local.date() == today_date
            and end_time > current_time
            and session.day_reminder_sent_at is None
        ):
            if dry_run:
                day_reminders_sent += 1
            elif send_session_today_reminder_email(session):
                session.day_reminder_sent_at = current_time
                session.save(update_fields=['day_reminder_sent_at'])
                day_reminders_sent += 1

    logger.info(
        "Rappels séances exécutés (dry_run=%s) : %d rappel(s) jour J, %d rappel(s) post-séance.",
        dry_run,
        day_reminders_sent,
        post_reminders_sent,
    )
    return {
        'timestamp': current_time.isoformat(),
        'dry_run': dry_run,
        'day_reminders_sent': day_reminders_sent,
        'post_reminders_sent': post_reminders_sent,
    }
