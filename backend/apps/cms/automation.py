"""
Service d'exécution et d'amorçage des e-mails automatiques (anniversaires & fêtes).

Toutes les règles sont opt-in (`is_enabled=False` par défaut) et idempotentes grâce
à `AutomatedEmailDispatchLog`.
"""
from __future__ import annotations

import calendar
from datetime import date
import logging

from django.contrib.auth import get_user_model
from django.utils import timezone

from apps.core.emails import send_cms_campaign_emails
from .models import AutomatedEmailDispatchLog, AutomatedEmailRule, EmailCampaign

logger = logging.getLogger('notifications')

DEFAULT_AUTOMATED_RULES = [
    {
        'code': 'birthday',
        'name': 'Anniversaire des membres',
        'trigger_type': AutomatedEmailRule.TriggerType.BIRTHDAY,
        'is_enabled': False,
        'fixed_month': None,
        'fixed_day': None,
        'scheduled_date': None,
        'category': EmailCampaign.Category.BIRTHDAY,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Joyeux anniversaire {prenom} — Toute l’équipe JeMentore fête votre journée !',
        'preheader': 'Tous nos vœux de bonheur et de réussite de la part de JeMentore.',
        'greeting': 'Cher/Chère {prenom},',
        'intro_body': (
            "Toute la communauté JeMentore (élèves, familles et mentors) se joint à nous pour vous souhaiter "
            "un très joyeux anniversaire !\n\n"
            "Merci pour votre présence et votre engagement solidaire au service de la réussite scolaire."
        ),
        'highlight_items': 'Occasion : Anniversaire\nCommunauté : JeMentore — Solidarité Éducative',
        'cta_label': 'Accéder à mon espace',
        'cta_url': '/dashboard',
        'outro_body': 'Nous vous souhaitons une très belle année à venir !',
    },
    {
        'code': 'christmas',
        'name': 'Noël (25 décembre)',
        'trigger_type': AutomatedEmailRule.TriggerType.FIXED_DATE,
        'is_enabled': False,
        'fixed_month': 12,
        'fixed_day': 25,
        'scheduled_date': None,
        'category': EmailCampaign.Category.EVENT,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Joyeuses fêtes de Noël de la part de JeMentore !',
        'preheader': 'Paix, joie et solidarité en cette période de fêtes.',
        'greeting': 'Bonjour {prenom},',
        'intro_body': (
            "En ce 25 décembre, toute l’équipe JeMentore vous souhaite un très joyeux Noël et de chaleureux "
            "moments de partage auprès de vos proches.\n\n"
            "Merci pour votre engagement précieux tout au long de l’année auprès des élèves."
        ),
        'highlight_items': 'Occasion : Noël\nMessage : Paix, joie et solidarité éducative',
        'cta_label': 'Découvrir nos actualités',
        'cta_url': '/actualites',
        'outro_body': 'Belles fêtes de fin d’année !',
    },
    {
        'code': 'new-year',
        'name': 'Nouvel An (1er janvier)',
        'trigger_type': AutomatedEmailRule.TriggerType.FIXED_DATE,
        'is_enabled': False,
        'fixed_month': 1,
        'fixed_day': 1,
        'scheduled_date': None,
        'category': EmailCampaign.Category.EVENT,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Bonne année solidaire {prenom} — Vœux de réussite JeMentore',
        'preheader': 'Une nouvelle année d’entraide et de réussite scolaire commence.',
        'greeting': 'Bonjour {prenom},',
        'intro_body': (
            "Toute l’équipe JeMentore vous adresse ses meilleurs vœux de santé, de sérénité et de réussite "
            "pour cette nouvelle année !\n\n"
            "Ensemble, continuons à accompagner chaque élève vers la confiance et la réussite."
        ),
        'highlight_items': 'Occasion : Nouvel An\nCap : Solidarité Éducative Comores & Diaspora',
        'cta_label': 'Ouvrir mon espace',
        'cta_url': '/dashboard',
        'outro_body': 'Très belle année à vous et à vos proches !',
    },
    {
        'code': 'ramadan',
        'name': 'Début du Ramadan (date variable)',
        'trigger_type': AutomatedEmailRule.TriggerType.CUSTOM_DATE,
        'is_enabled': False,
        'fixed_month': None,
        'fixed_day': None,
        'scheduled_date': None,
        'category': EmailCampaign.Category.EVENT,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Ramadan Mubarak {prenom} — Vœux de paix et de sérénité',
        'preheader': 'Toute l’équipe JeMentore vous souhaite un mois de Ramadan béni.',
        'greeting': 'Bonjour {prenom},',
        'intro_body': (
            "À l’occasion du mois béni de Ramadan, toute l’équipe JeMentore vous souhaite un Ramadan Mubarak "
            "rempli de paix, de fraternité et de bénédictions pour vous et votre famille.\n\n"
            "Les créneaux de tutorat restent adaptés avec bienveillance pendant cette période."
        ),
        'highlight_items': 'Occasion : Mois de Ramadan\nAdaptabilité : Horaires souples selon les disponibilités',
        'cta_label': 'Voir mon emploi du temps',
        'cta_url': '/dashboard',
        'outro_body': 'Ramadan Kareem à toute notre communauté !',
    },
    {
        'code': 'eid-al-fitr',
        'name': 'Aïd el-Fitr (date variable)',
        'trigger_type': AutomatedEmailRule.TriggerType.CUSTOM_DATE,
        'is_enabled': False,
        'fixed_month': None,
        'fixed_day': None,
        'scheduled_date': None,
        'category': EmailCampaign.Category.EVENT,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Eid Mubarak {prenom} — Joyeuse fête de l’Aïd el-Fitr !',
        'preheader': 'Tous nos vœux de joie et de partage pour l’Aïd el-Fitr.',
        'greeting': 'Bonjour {prenom},',
        'intro_body': (
            "Toute l’équipe JeMentore vous souhaite une très belle fête de l’Aïd el-Fitr, entouré(e) de vos "
            "proches et dans la joie du partage.\n\n"
            "Eid Mubarak à vous et à toute votre famille !"
        ),
        'highlight_items': 'Occasion : Aïd el-Fitr\nMessage : Paix, joie et fraternité',
        'cta_label': 'Accéder à JeMentore',
        'cta_url': '/',
        'outro_body': 'Très belle fête à tous !',
    },
    {
        'code': 'easter',
        'name': 'Pâques (date variable)',
        'trigger_type': AutomatedEmailRule.TriggerType.CUSTOM_DATE,
        'is_enabled': False,
        'fixed_month': None,
        'fixed_day': None,
        'scheduled_date': None,
        'category': EmailCampaign.Category.EVENT,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Joyeuses fêtes de Pâques de la part de JeMentore !',
        'preheader': 'Tous nos vœux printaniers de paix et de renouveau.',
        'greeting': 'Bonjour {prenom},',
        'intro_body': (
            "À l’occasion des fêtes de Pâques, toute l’équipe JeMentore vous souhaite de très beaux moments "
            "de repos, de joie et de partage en famille.\n\n"
            "Merci pour votre engagement continu auprès des élèves."
        ),
        'highlight_items': 'Occasion : Pâques\nCommunauté : JeMentore',
        'cta_label': 'Découvrir les missions',
        'cta_url': '/missions',
        'outro_body': 'Joyeuses Pâques !',
    },
    {
        'code': 'comoros-independence',
        'name': 'Fête nationale des Comores (6 juillet)',
        'trigger_type': AutomatedEmailRule.TriggerType.FIXED_DATE,
        'is_enabled': False,
        'fixed_month': 7,
        'fixed_day': 6,
        'scheduled_date': None,
        'category': EmailCampaign.Category.EVENT,
        'audience': EmailCampaign.Audience.ALL_ACTIVE,
        'subject': 'Bonne fête nationale du 6 juillet — Solidarité Éducative Comores',
        'preheader': 'Fier(e)s de faire grandir l’éducation entre les Comores et la diaspora.',
        'greeting': 'Bonjour {prenom},',
        'intro_body': (
            "En ce 6 juillet, toute l’équipe JeMentore célèbre l’unité, l’espoir et la réussite de la jeunesse "
            "comorienne à Ngazidja, Ndzuwani, Mwali et au sein de la diaspora.\n\n"
            "Merci de faire vivre cette solidarité éducative chaque semaine."
        ),
        'highlight_items': 'Occasion : 6 juillet — Fête nationale des Comores\nÎles : Ngazidja • Ndzuwani • Mwali',
        'cta_label': 'Voir notre rapport d’impact',
        'cta_url': '/rapport-impact',
        'outro_body': 'Bonne fête à toutes et à tous !',
    },
]


def ensure_default_automated_rules() -> None:
    """Crée les règles standard manquantes (désactivées par défaut) sans écraser les personnalisations."""
    for preset in DEFAULT_AUTOMATED_RULES:
        AutomatedEmailRule.objects.get_or_create(
            code=preset['code'],
            defaults=preset,
        )


def _filter_birthday_recipients(recipients: list[dict], target_date: date) -> list[dict]:
    """Filtre les destinataires actifs dont l'anniversaire tombe à `target_date`."""
    User = get_user_model()
    birthday_qs = User.objects.filter(
        is_active=True,
        birth_date__isnull=False,
        birth_date__month=target_date.month,
        birth_date__day=target_date.day,
    )
    # Gestion du 29 février les années non bissextiles : envoi le 28 février
    if target_date.month == 2 and target_date.day == 28 and not calendar.isleap(target_date.year):
        birthday_qs = User.objects.filter(
            is_active=True,
            birth_date__isnull=False,
            birth_date__month=2,
            birth_date__day__in=[28, 29],
        )

    birthday_emails = {
        (email or '').strip().lower()
        for email in birthday_qs.values_list('email', flat=True)
        if email
    }
    return [r for r in recipients if (r.get('email') or '').strip().lower() in birthday_emails]


def _rule_matches_date(rule: AutomatedEmailRule, target_date: date) -> tuple[bool, str]:
    """Retourne (correspond_au_jour, occurrence_key)."""
    if rule.trigger_type == AutomatedEmailRule.TriggerType.BIRTHDAY:
        return True, str(target_date.year)
    if rule.trigger_type == AutomatedEmailRule.TriggerType.FIXED_DATE:
        if rule.fixed_month == target_date.month and rule.fixed_day == target_date.day:
            return True, f'{target_date.year}-{target_date.month:02d}-{target_date.day:02d}'
        return False, ''
    if rule.trigger_type == AutomatedEmailRule.TriggerType.CUSTOM_DATE:
        if rule.scheduled_date == target_date:
            return True, target_date.isoformat()
        return False, ''
    return False, ''


def run_automated_emails_for_date(
    target_date: date | None = None,
    *,
    dry_run: bool = False,
    rule_codes: list[str] | None = None,
) -> dict:
    """
    Exécute toutes les règles activées correspondant à `target_date` (aujourd'hui au fuseau local par défaut).
    Retourne un résumé détaillé pour l'admin et le cron.
    """
    ensure_default_automated_rules()
    effective_date = target_date or timezone.localdate()

    qs = AutomatedEmailRule.objects.filter(is_enabled=True)
    if rule_codes:
        qs = qs.filter(code__in=rule_codes)

    results = []
    total_sent = 0

    for rule in qs:
        matches, occurrence_key = _rule_matches_date(rule, effective_date)
        if not matches:
            continue

        candidates = EmailCampaign.resolve_recipients(rule.audience, '')
        if rule.trigger_type == AutomatedEmailRule.TriggerType.BIRTHDAY:
            candidates = _filter_birthday_recipients(candidates, effective_date)

        already_sent = set(
            AutomatedEmailDispatchLog.objects.filter(
                rule=rule,
                occurrence_key=occurrence_key,
            ).values_list('recipient_email', flat=True)
        )
        pending_recipients = [
            rec for rec in candidates
            if (rec.get('email') or '').strip().lower() not in already_sent
        ]

        if not pending_recipients:
            results.append({
                'code': rule.code,
                'name': rule.name,
                'occurrence_key': occurrence_key,
                'matched_count': len(candidates),
                'sent_count': 0,
                'dry_run': dry_run,
            })
            continue

        if dry_run:
            results.append({
                'code': rule.code,
                'name': rule.name,
                'occurrence_key': occurrence_key,
                'matched_count': len(candidates),
                'sent_count': len(pending_recipients),
                'dry_run': True,
            })
            total_sent += len(pending_recipients)
            continue

        payload = {
            'category': rule.category,
            'subject': rule.subject,
            'preheader': rule.preheader,
            'greeting': rule.greeting,
            'intro_body': rule.intro_body,
            'highlight_items': rule.highlight_items,
            'cta_label': rule.cta_label,
            'cta_url': rule.cta_url,
            'outro_body': rule.outro_body,
            'signature': rule.signature,
        }

        sent_for_rule = 0
        for rec in pending_recipients:
            if send_cms_campaign_emails(payload, [rec], is_test=False):
                AutomatedEmailDispatchLog.objects.get_or_create(
                    rule=rule,
                    recipient_email=rec['email'],
                    occurrence_key=occurrence_key,
                )
                sent_for_rule += 1

        if sent_for_rule > 0:
            rule.last_sent_at = timezone.now()
            rule.last_sent_count = sent_for_rule
            rule.save(update_fields=['last_sent_at', 'last_sent_count', 'updated_at'])

        total_sent += sent_for_rule
        logger.info(
            "Automatisation e-mail '%s' (%s) exécutée : %d envoyé(s).",
            rule.code,
            occurrence_key,
            sent_for_rule,
        )
        results.append({
            'code': rule.code,
            'name': rule.name,
            'occurrence_key': occurrence_key,
            'matched_count': len(candidates),
            'sent_count': sent_for_rule,
            'dry_run': False,
        })

    return {
        'date': effective_date.isoformat(),
        'dry_run': dry_run,
        'total_sent': total_sent,
        'rules': results,
    }
