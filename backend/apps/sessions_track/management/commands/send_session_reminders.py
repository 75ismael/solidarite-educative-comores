"""
Commande cron (à lancer ex. toutes les 15-30 min) :
- envoie un rappel « vous avez cours aujourd'hui » le jour de la séance
- envoie un rappel « évaluation + carnet de liaison » une fois la séance terminée
"""
from django.core.management.base import BaseCommand

from apps.sessions_track.reminders import run_session_reminders


class Command(BaseCommand):
    help = "Envoie les rappels automatiques de cours du jour et les rappels d'évaluation / carnet de liaison après cours."

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Simule les rappels sans envoyer aucun e-mail.',
        )

    def handle(self, *args, **options):
        summary = run_session_reminders(dry_run=bool(options.get('dry_run')))
        mode = 'SIMULATION' if summary['dry_run'] else 'ENVOI'
        self.stdout.write(
            self.style.SUCCESS(
                f"[{mode}] Rappels jour J : {summary['day_reminders_sent']} • "
                f"Rappels évaluation/carnet post-séance : {summary['post_reminders_sent']}"
            )
        )
