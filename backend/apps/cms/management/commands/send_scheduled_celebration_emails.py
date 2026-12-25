"""
Commande cron quotidienne : envoie les e-mails automatiques activés (anniversaires & fêtes).

Exemple crontab (tous les jours à 08h00 heure serveur) :
    0 8 * * * /home/ubuntu/solidarite-educative-comores/venv/bin/python /home/ubuntu/solidarite-educative-comores/backend/manage.py send_scheduled_celebration_emails
"""
from datetime import date

from django.core.management.base import BaseCommand, CommandError

from apps.cms.automation import run_automated_emails_for_date


class Command(BaseCommand):
    help = "Envoie les e-mails automatiques activés pour la date du jour (anniversaires, Noël, Ramadan, Pâques...)."

    def add_arguments(self, parser):
        parser.add_argument(
            '--date',
            type=str,
            default='',
            help='Date cible au format AAAA-MM-JJ (par défaut : date locale du jour).',
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Simule les envois sans envoyer aucun e-mail.',
        )

    def handle(self, *args, **options):
        raw_date = (options.get('date') or '').strip()
        target_date = None
        if raw_date:
            try:
                target_date = date.fromisoformat(raw_date)
            except ValueError as exc:
                raise CommandError(f"Date invalide '{raw_date}' (attendu AAAA-MM-JJ).") from exc

        summary = run_automated_emails_for_date(
            target_date=target_date,
            dry_run=bool(options.get('dry_run')),
        )
        mode_label = 'SIMULATION' if summary['dry_run'] else 'ENVOI'
        self.stdout.write(
            self.style.SUCCESS(
                f"[{mode_label}] {summary['date']} — {summary['total_sent']} e-mail(s) "
                f"sur {len(summary['rules'])} règle(s) active(s) du jour."
            )
        )
        for row in summary['rules']:
            self.stdout.write(
                f"  - {row['name']} ({row['code']}): {row['sent_count']}/{row['matched_count']} destinataire(s)"
            )
