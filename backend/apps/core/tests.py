from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings

from apps.core.emails import INLINE_LOGO_CID, send_login_otp_email, send_registration_confirmation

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
