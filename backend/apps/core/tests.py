from datetime import timedelta
import sys
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.conf import settings
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.core.emails import (
    INLINE_LOGO_CID,
    build_cms_campaign_content,
    publish_oci_notification,
    send_login_otp_email,
    send_registration_confirmation,
    send_safeguarding_alert_notification,
    send_tech_alert,
)
from apps.core.notifications.config import get_oci_topic_ocid

User = get_user_model()


class EmailBrandingAndCopyableCodeTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username='email_tester',
            email='email_tester@test.km',
            password='password123',
            first_name='Nadia',
            last_name='Msa',
        )

    def test_settings_default_email_logo_url_points_to_public_root(self):
        self.assertTrue(settings.EMAIL_LOGO_URL.endswith('/logo.png'))
        self.assertNotIn('/frontend/public/', settings.EMAIL_LOGO_URL)

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_otp_email_embeds_site_logo_cid_and_copyable_contiguous_code(self):
        sent = send_login_otp_email(self.user, otp_code='482910', expiry_minutes=10, ip_address='127.0.0.1')
        self.assertEqual(sent, 1)
        self.assertEqual(len(mail.outbox), 1)

        msg = mail.outbox[0]
        self.assertIn('Code de vérification : 482910', msg.body)

        html = msg.alternatives[0][0]
        self.assertIn(f'src="cid:{INLINE_LOGO_CID}"', html)
        self.assertIn('482910', html)
        self.assertIn('user-select:all', html)

        raw_mime = msg.message()
        self.assertEqual(raw_mime.get_content_subtype(), 'related')
        image_parts = [p for p in raw_mime.walk() if p.get_content_type() == 'image/png']
        self.assertEqual(len(image_parts), 1)
        self.assertEqual(image_parts[0]['Content-ID'], f'<{INLINE_LOGO_CID}>')

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        EMAIL_INLINE_LOGO=False,
    )
    def test_email_falls_back_to_public_logo_url_when_inline_disabled(self):
        sent = send_registration_confirmation(self.user, token='tok-abc', expiry_hours=24, notify_admin=False)
        self.assertEqual(sent, 1)
        html = mail.outbox[0].alternatives[0][0]
        self.assertIn(f'src="{settings.EMAIL_LOGO_URL}"', html)
        self.assertIn('user-select:all', html)

    def test_cms_campaign_browser_preview_replaces_cid_with_public_logo(self):
        subject, text, html = build_cms_campaign_content(
            {
                'category': 'EVENT',
                'subject': 'Rencontre {prenom}',
                'greeting': 'Bonjour {prenom},',
                'intro_body': 'Invitation spéciale.',
                'cta_label': 'Voir',
                'cta_url': '/missions',
            },
            first_name='Amina',
            for_browser_preview=True,
        )
        self.assertEqual(subject, 'Rencontre Amina')
        self.assertIn('Bonjour Amina,', text)
        self.assertIn('src="/logo.png"', html)


class OciNotificationsTests(TestCase):
    @override_settings(OCI_NOTIFICATIONS_ENABLED=False)
    def test_publish_returns_false_when_disabled(self):
        self.assertFalse(publish_oci_notification('tech', 'Titre', 'Corps'))

    @override_settings(
        OCI_NOTIFICATIONS_ENABLED=True,
        OCI_TOPIC_TECH_OCID='ocid1.onstopic.oc1..tech',
        OCI_TENANCY_OCID='',
    )
    def test_publish_returns_false_when_auth_config_incomplete(self):
        self.assertFalse(publish_oci_notification('tech', 'Titre', 'Corps'))

    @override_settings(
        OCI_TOPIC_DEFAULT_OCID='ocid1.onstopic.oc1..default',
        OCI_TOPIC_TECH_OCID='ocid1.onstopic.oc1..tech',
        OCI_TOPIC_SAFEGUARDING_OCID='ocid1.onstopic.oc1..safeguarding',
    )
    def test_topic_ocid_resolution_falls_back_to_default(self):
        self.assertEqual(get_oci_topic_ocid('tech'), 'ocid1.onstopic.oc1..tech')
        self.assertEqual(get_oci_topic_ocid('safeguarding'), 'ocid1.onstopic.oc1..safeguarding')
        self.assertEqual(get_oci_topic_ocid('admin'), 'ocid1.onstopic.oc1..default')

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        EMAIL_TO_TECH='tech@jementore.fr',
        OCI_NOTIFICATIONS_ENABLED=True,
        OCI_REGION='eu-paris-1',
        OCI_TENANCY_OCID='ocid1.tenancy.oc1..test',
        OCI_USER_OCID='ocid1.user.oc1..test',
        OCI_FINGERPRINT='aa:bb:cc',
        OCI_PRIVATE_KEY_CONTENT='-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----',
        OCI_TOPIC_TECH_OCID='ocid1.onstopic.oc1..tech',
        OCI_TOPIC_SAFEGUARDING_OCID='ocid1.onstopic.oc1..safeguarding',
        SAFEGUARDING_OFFICER_EMAIL='protection@jementore.fr',
    )
    def test_internal_alerts_dispatch_to_both_email_and_oci_ons(self):
        mock_client = MagicMock()
        mock_client.publish_message.return_value = SimpleNamespace(
            data=SimpleNamespace(message_id='msg-123')
        )

        class FakeMessageDetails:
            def __init__(self, title=None, body=None):
                self.title = title
                self.body = body

        fake_oci_models = SimpleNamespace(MessageDetails=FakeMessageDetails)
        fake_oci_ons = SimpleNamespace(
            NotificationDataPlaneClient=MagicMock(return_value=mock_client),
            models=fake_oci_models,
        )
        fake_oci = SimpleNamespace(
            config=SimpleNamespace(validate_config=MagicMock()),
            ons=fake_oci_ons,
            exceptions=SimpleNamespace(ServiceError=Exception),
        )

        with patch.dict(
            sys.modules,
            {
                'oci': fake_oci,
                'oci.ons': fake_oci_ons,
                'oci.ons.models': fake_oci_models,
            },
        ):
            sent_tech = send_tech_alert('Disque plein', 'Utilisation à 95%')
            report = SimpleNamespace(
                report_number='SG-2026-001',
                urgency='CRITIQUE',
                created_at=timezone.now(),
                category='Signalement urgent',
            )
            sent_sg = send_safeguarding_alert_notification(report)

        self.assertEqual(sent_tech, 1)
        self.assertEqual(sent_sg, 1)
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(mock_client.publish_message.call_count, 2)

        first_call = mock_client.publish_message.call_args_list[0].kwargs
        self.assertEqual(first_call['topic_id'], 'ocid1.onstopic.oc1..tech')
        self.assertEqual(first_call['message_details'].title, '[JeMentore - Technique] Disque plein')
        self.assertIn('Utilisation à 95%', first_call['message_details'].body)

        second_call = mock_client.publish_message.call_args_list[1].kwargs
        self.assertEqual(second_call['topic_id'], 'ocid1.onstopic.oc1..safeguarding')
        self.assertEqual(second_call['message_details'].title, '[CONFIDENTIEL - Protection] Signalement SG-2026-001')

    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        EMAIL_TO_TECH='tech@jementore.fr',
        OCI_NOTIFICATIONS_ENABLED=True,
        OCI_REGION='eu-paris-1',
        OCI_TENANCY_OCID='ocid1.tenancy.oc1..test',
        OCI_USER_OCID='ocid1.user.oc1..test',
        OCI_FINGERPRINT='aa:bb:cc',
        OCI_PRIVATE_KEY_PATH='/tmp/oci.pem',
        OCI_TOPIC_TECH_OCID='ocid1.onstopic.oc1..tech',
    )
    def test_oci_failure_never_breaks_email_delivery(self):
        mock_client = MagicMock()
        mock_client.publish_message.side_effect = RuntimeError('OCI network timeout')

        fake_oci_models = SimpleNamespace(MessageDetails=lambda title=None, body=None: (title, body))
        fake_oci_ons = SimpleNamespace(
            NotificationDataPlaneClient=MagicMock(return_value=mock_client),
            models=fake_oci_models,
        )
        fake_oci = SimpleNamespace(
            config=SimpleNamespace(validate_config=MagicMock()),
            ons=fake_oci_ons,
            exceptions=SimpleNamespace(ServiceError=Exception),
        )

        with patch.dict(
            sys.modules,
            {
                'oci': fake_oci,
                'oci.ons': fake_oci_ons,
                'oci.ons.models': fake_oci_models,
            },
        ):
            sent = send_tech_alert('Erreur critique', 'Détail technique')

        self.assertEqual(sent, 1)
        self.assertEqual(len(mail.outbox), 1)


class StructuredErrorHandlerTests(TestCase):
    def test_unhandled_exception_returns_structured_500_with_reference_id(self):
        from apps.core.exceptions import custom_exception_handler

        request = SimpleNamespace(method='GET', path='/api/test/')
        with patch('apps.core.exceptions.logger') as mock_logger:
            response = custom_exception_handler(RuntimeError('boom'), {'request': request})

        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.data['code'], 'SERVER_ERROR')
        self.assertEqual(response.data['status'], 500)
        self.assertTrue(response.data['reference_id'].startswith('ERR-'))
        self.assertIn('erreur technique', response.data['detail'])
        mock_logger.exception.assert_called_once()

    def test_unknown_api_route_returns_json_404_instead_of_html(self):
        res = self.client.get('/api/route-inexistante/')
        self.assertEqual(res.status_code, 404)
        data = res.json()
        self.assertEqual(data['code'], 'NOT_FOUND')
        self.assertEqual(data['status'], 404)
        self.assertIn('introuvable', data['detail'])


class AnnouncementPopupTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.mentor = User.objects.create_user(
            username='popup_mentor',
            email='popup_mentor@test.km',
            password='password123',
            role=User.Role.VOLUNTEER,
        )
        self.parent = User.objects.create_user(
            username='popup_parent',
            email='popup_parent@test.km',
            password='password123',
            role=User.Role.PARENT,
        )

    def test_popup_registered_in_django_admin_and_endpoint_is_read_only(self):
        from apps.core.models import AnnouncementPopup

        self.assertIn(AnnouncementPopup, admin.site._registry)
        post_res = self.client.post('/api/core/popups/active/', {'title': 'Hacked'}, format='json')
        self.assertEqual(post_res.status_code, 405)

    def test_active_popups_filter_by_is_active_dates_audience_and_priority(self):
        from apps.core.models import AnnouncementPopup

        now = timezone.now()
        # Inactif -> exclu
        AnnouncementPopup.objects.create(
            title='Inactif',
            message='Non visible',
            is_active=False,
            target_audience='all',
            priority=100,
        )
        # Futur -> exclu
        AnnouncementPopup.objects.create(
            title='Futur',
            message='Pas encore',
            is_active=True,
            start_at=now + timedelta(hours=2),
            target_audience='all',
            priority=90,
        )
        # Expiré -> exclu
        AnnouncementPopup.objects.create(
            title='Expiré',
            message='Terminé',
            is_active=True,
            end_at=now - timedelta(hours=1),
            target_audience='all',
            priority=90,
        )
        # Actif pour tous (priorité basse)
        AnnouncementPopup.objects.create(
            title='Annonce générale',
            message='Message général',
            is_active=True,
            target_audience='all',
            priority=5,
        )
        # Actif pour visiteurs (priorité haute)
        AnnouncementPopup.objects.create(
            title='Bienvenue visiteur',
            message='Message visiteur',
            is_active=True,
            start_at=now - timedelta(hours=1),
            end_at=now + timedelta(hours=1),
            target_audience='visitors',
            priority=20,
        )
        # Actif pour mentors uniquement
        AnnouncementPopup.objects.create(
            title='Info Mentors',
            message='Réunion mentors',
            is_active=True,
            target_audience='mentors',
            priority=30,
        )
        # Actif pour familles/élèves uniquement
        AnnouncementPopup.objects.create(
            title='Info Familles',
            message='Rentrée scolaire',
            is_active=True,
            target_audience='students',
            priority=25,
        )

        # 1. Visiteur non connecté -> visitors (20) puis all (5)
        anon_res = self.client.get('/api/core/popups/active/')
        self.assertEqual(anon_res.status_code, 200)
        self.assertEqual([p['title'] for p in anon_res.data], ['Bienvenue visiteur', 'Annonce générale'])

        # 2. Mentor connecté -> mentors (30) puis all (5)
        self.client.force_authenticate(user=self.mentor)
        mentor_res = self.client.get('/api/core/popups/active/')
        self.assertEqual(mentor_res.status_code, 200)
        self.assertEqual([p['title'] for p in mentor_res.data], ['Info Mentors', 'Annonce générale'])

        # 3. Parent connecté -> students (25) puis all (5)
        self.client.force_authenticate(user=self.parent)
        parent_res = self.client.get('/api/core/popups/active/')
        self.assertEqual(parent_res.status_code, 200)
        self.assertEqual([p['title'] for p in parent_res.data], ['Info Familles', 'Annonce générale'])
