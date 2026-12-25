from datetime import timedelta
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.matching.models import LiaisonNote, Pairing
from apps.pedagogy.models import Student, Subject
from apps.sessions_track.models import SessionReport, TutoringSession
from apps.sessions_track.reminders import run_session_reminders

User = get_user_model()


class SessionRemindersAndFeedbackTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.volunteer = User.objects.create_user(
            username='mentor_sess',
            email='mentor.sess@test.km',
            password='password123',
            first_name='Salim',
            last_name='Bacar',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.parent = User.objects.create_user(
            username='parent_sess',
            email='parent.sess@test.km',
            password='password123',
            first_name='Fatima',
            last_name='Ali',
            role=User.Role.PARENT,
            email_verified=True,
        )
        self.admin = User.objects.create_user(
            username='admin_sess',
            email='admin.sess@test.km',
            password='password123',
            role=User.Role.ADMIN,
            email_verified=True,
        )
        self.subject, _ = Subject.objects.get_or_create(name='Mathématiques')
        self.student = Student.objects.create(
            first_name='Nassim',
            last_name='Ali',
            parent=self.parent,
            school_level=Student.SchoolLevel.COLLEGE,
            grade='3ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            parental_consent_granted=True,
        )
        self.pairing = Pairing.objects.create(
            student=self.student,
            volunteer=self.volunteer,
            subject=self.subject,
        )

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_day_of_session_and_post_session_reminders_are_sent_once(self):
        now = timezone.now()
        upcoming_today = TutoringSession.objects.create(
            pairing=self.pairing,
            title='Équations du 1er degré',
            scheduled_at=now + timedelta(hours=2),
            duration_minutes=60,
            mode=TutoringSession.Mode.REMOTE,
        )
        ended_session = TutoringSession.objects.create(
            pairing=self.pairing,
            title='Théorème de Thalès',
            scheduled_at=now - timedelta(hours=3),
            duration_minutes=60,
            mode=TutoringSession.Mode.REMOTE,
        )

        # 1. Exécution via la commande cron Django
        call_command('send_session_reminders')
        self.assertEqual(len(mail.outbox), 2)

        subjects = [m.subject for m in mail.outbox]
        self.assertTrue(any("cours aujourd'hui" in s for s in subjects))
        self.assertTrue(any("l'évaluation et le carnet de liaison" in s for s in subjects))
        self.assertEqual(mail.outbox[0].to, ['mentor.sess@test.km'])
        self.assertEqual(mail.outbox[1].to, ['mentor.sess@test.km'])

        upcoming_today.refresh_from_db()
        ended_session.refresh_from_db()
        self.assertIsNotNone(upcoming_today.day_reminder_sent_at)
        self.assertIsNotNone(ended_session.post_session_reminder_sent_at)

        # 2. Idempotence : une 2ème exécution immédiate ne renvoie rien en double
        summary_again = run_session_reminders(now=now)
        self.assertEqual(summary_again['day_reminders_sent'], 0)
        self.assertEqual(summary_again['post_reminders_sent'], 0)
        self.assertEqual(len(mail.outbox), 2)

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        EMAIL_TO_COORDINATION='coordination@jementore.fr',
    )
    def test_session_report_checklist_creates_liaison_note_alerts_admin_and_allows_admin_notes(self):
        session = TutoringSession.objects.create(
            pairing=self.pairing,
            title='Révisions Brevet',
            scheduled_at=timezone.now() - timedelta(hours=2),
            duration_minutes=90,
        )

        # 1. Un autre utilisateur (parent) ne peut pas soumettre le bilan du bénévole
        self.client.force_authenticate(user=self.parent)
        forbidden_res = self.client.post(
            '/api/sessions/reports/',
            {
                'session': session.id,
                'attendance': 'PRESENT',
                'topics_covered': 'Test non autorisé',
            },
            format='json',
        )
        self.assertEqual(forbidden_res.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Le bénévole soumet son bilan avec problèmes cochés + suggestions + mot carnet
        self.client.force_authenticate(user=self.volunteer)
        mail.outbox.clear()
        res = self.client.post(
            '/api/sessions/reports/',
            {
                'session': session.id,
                'attendance': 'PRESENT',
                'duration_actual_minutes': 90,
                'topics_covered': 'Calcul littéral et fractions',
                'understanding_level': 3,
                'encountered_issues': ['CONNECTIVITY', 'MISSING_MATERIALS'],
                'mentoring_positives': ['GOOD_PROGRESS', 'PARENT_SUPPORT'],
                'improvement_suggestions': 'Envoyer les annales PDF avant la prochaine séance.',
                'liaison_note_message': 'Très bonne séance malgré deux coupures réseau.',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['liaison_note_updated'])
        self.assertEqual(res.data['admin_follow_up_status'], 'IN_REVIEW')
        self.assertIn('Connexion internet / réseau instable', res.data['encountered_issues_labels'])

        # Le carnet de liaison a bien été alimenté et la coordination alertée
        self.assertTrue(
            LiaisonNote.objects.filter(
                pairing=self.pairing,
                author=self.volunteer,
                message__icontains='coupures réseau',
            ).exists()
        )
        self.assertTrue(any('Suivi Mentorat' in m.subject for m in mail.outbox))

        # 3. Un bénévole ne peut pas accéder à la vue admin de suivi/notes
        self.assertEqual(
            self.client.get('/api/sessions/reports/feedback/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 4. L'admin consulte le retour et prend note
        self.client.force_authenticate(user=self.admin)
        list_res = self.client.get('/api/sessions/reports/feedback/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        report_id = list_res.data[0]['id']

        note_res = self.client.patch(
            f'/api/sessions/reports/{report_id}/admin-notes/',
            {
                'admin_notes': 'Annales PDF envoyées au binôme + forfait data vérifié.',
                'admin_follow_up_status': 'RESOLVED',
            },
            format='json',
        )
        self.assertEqual(note_res.status_code, status.HTTP_200_OK)
        self.assertEqual(note_res.data['admin_follow_up_status'], 'RESOLVED')
        self.assertIn('Annales PDF envoyées', note_res.data['admin_notes'])
        self.assertIsNotNone(note_res.data['admin_reviewed_at'])
