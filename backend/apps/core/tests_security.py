from io import BytesIO
import tempfile
from PIL import Image
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import LoginOTP
from apps.cms.models import Testimonial
from apps.core.notifications.transports.email import mask_email
from apps.matching.models import Pairing
from apps.pedagogy.models import LearningObjective, Student, Subject
from apps.sessions_track.models import TutoringSession

User = get_user_model()


def _make_png_file(name='valid.png') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (16, 16), color='teal').save(buf, format='PNG')
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type='image/png')


class SecurityHardeningTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='sec_admin',
            email='sec_admin@test.km',
            password='password123',
            role=User.Role.ADMIN,
            email_verified=True,
        )
        self.volunteer = User.objects.create_user(
            username='sec_vol',
            email='sec_vol@test.km',
            password='password123',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.parent = User.objects.create_user(
            username='sec_parent',
            email='sec_parent@test.km',
            password='password123',
            role=User.Role.PARENT,
            email_verified=True,
        )
        self.outsider = User.objects.create_user(
            username='sec_outsider',
            email='sec_outsider@test.km',
            password='password123',
            role=User.Role.PARENT,
            email_verified=True,
        )
        self.subject, _ = Subject.objects.get_or_create(name='Français')
        self.student = Student.objects.create(
            parent=self.parent,
            first_name='Sami',
            last_name='Ali',
            school_level=Student.SchoolLevel.COLLEGE,
            grade='4ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            parental_consent_granted=True,
        )
        self.pairing = Pairing.objects.create(
            student=self.student,
            volunteer=self.volunteer,
            coordinator=self.admin,
            subject=self.subject,
        )
        self.session = TutoringSession.objects.create(
            pairing=self.pairing,
            title='Séance grammaire',
            scheduled_at=timezone.now(),
        )
        self.objective = LearningObjective.objects.create(
            student=self.student,
            subject=self.subject,
            description='Maîtriser la conjugaison',
        )

    def tearDown(self):
        cache.clear()

    def test_f01_idor_and_role_checks_on_pairings_notes_sessions_and_objectives(self):
        # 1. Un non-coordinateur ne peut pas créer de binôme
        self.client.force_authenticate(user=self.outsider)
        res_pair = self.client.post(
            '/api/matching/pairings/',
            {
                'student': self.student.id,
                'volunteer': self.volunteer.id,
                'subject': self.subject.id,
            },
            format='json',
        )
        self.assertEqual(res_pair.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Un tiers ne peut ni lire ni écrire dans le carnet d'un autre binôme
        res_note = self.client.post(
            f'/api/matching/pairings/{self.pairing.id}/notes/',
            {'message': 'Injection non autorisée'},
            format='json',
        )
        self.assertEqual(res_note.status_code, status.HTTP_403_FORBIDDEN)

        # 3. Un tiers ne peut pas voir, créer ou modifier les objectifs pédagogiques d'un autre élève
        list_obj = self.client.get(f'/api/pedagogy/objectives/?student_id={self.student.id}')
        self.assertEqual(list_obj.status_code, status.HTTP_200_OK)
        items = list_obj.data.get('results', list_obj.data)
        self.assertEqual(len(items), 0)

        create_obj = self.client.post(
            '/api/pedagogy/objectives/',
            {
                'student': self.student.id,
                'subject': self.subject.id,
                'description': 'Objectif pirate',
            },
            format='json',
        )
        self.assertEqual(create_obj.status_code, status.HTTP_403_FORBIDDEN)

        patch_obj = self.client.patch(
            f'/api/pedagogy/objectives/{self.objective.id}/',
            {'description': 'Modifié'},
            format='json',
        )
        self.assertEqual(patch_obj.status_code, status.HTTP_404_NOT_FOUND)

        # 4. Le parent ne peut pas modifier la séance directement ; le bénévole assigné le peut
        self.client.force_authenticate(user=self.parent)
        patch_sess_parent = self.client.patch(
            f'/api/sessions/{self.session.id}/',
            {'title': 'Modifié par parent'},
            format='json',
        )
        self.assertEqual(patch_sess_parent.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.volunteer)
        patch_sess_vol = self.client.patch(
            f'/api/sessions/{self.session.id}/',
            {'title': 'Séance confirmée'},
            format='json',
        )
        self.assertEqual(patch_sess_vol.status_code, status.HTTP_200_OK)

    def test_f02_public_testimonial_requires_moderation_before_display(self):
        res = self.client.post(
            '/api/cms/testimonials/',
            {
                'name': 'Visiteur Anonyme',
                'role': 'Parent',
                'role_type': Testimonial.RoleType.PARENT,
                'quote': 'Très belle initiative solidaire pour nos enfants aux Comores.',
                'is_published': True,
                'is_featured': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res.data['is_published'])
        self.assertFalse(res.data['is_featured'])

        public_list = self.client.get('/api/cms/testimonials/')
        items = public_list.data.get('results', public_list.data)
        self.assertFalse(any(t['id'] == res.data['id'] for t in items))

    def test_f05_upload_blocks_svg_and_corrupted_images_and_accepts_valid_png(self):
        svg_payload = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        svg_file = SimpleUploadedFile('evil.svg', svg_payload, content_type='image/svg+xml')
        fake_png = SimpleUploadedFile('fake.png', b'not-an-image', content_type='image/png')

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                # Avatar SVG refusé
                self.client.force_authenticate(user=self.volunteer)
                res_svg_avatar = self.client.patch(
                    '/api/auth/me/',
                    {'avatar': svg_file},
                    format='multipart',
                )
                self.assertEqual(res_svg_avatar.status_code, status.HTTP_400_BAD_REQUEST)

                # Faux PNG refusé sur témoignage
                self.client.force_authenticate(user=None)
                res_fake_testi = self.client.post(
                    '/api/cms/testimonials/',
                    {
                        'name': 'Testeur',
                        'role': 'Mentor',
                        'quote': 'Un message suffisamment long pour passer la validation.',
                        'photo': fake_png,
                    },
                    format='multipart',
                )
                self.assertEqual(res_fake_testi.status_code, status.HTTP_400_BAD_REQUEST)

                # Logo SVG refusé sur partenaire
                svg_partner = SimpleUploadedFile('logo.svg', svg_payload, content_type='image/svg+xml')
                res_svg_partner = self.client.post(
                    '/api/cms/partners/',
                    {'name': 'Entreprise Test', 'logo': svg_partner},
                    format='multipart',
                )
                self.assertEqual(res_svg_partner.status_code, status.HTTP_400_BAD_REQUEST)

                # PNG valide accepté sur témoignage
                res_valid = self.client.post(
                    '/api/cms/testimonials/',
                    {
                        'name': 'Amina Validée',
                        'role': 'Mentor',
                        'quote': 'Un message valide avec une vraie image PNG.',
                        'photo': _make_png_file('ok.png'),
                    },
                    format='multipart',
                )
                self.assertEqual(res_valid.status_code, status.HTTP_201_CREATED)

    def test_f06_resend_otp_enforces_cooldown_and_throttling(self):
        otp = LoginOTP.objects.create(
            user=self.volunteer,
            code='123456',
            device_id='dev-sec-1',
            expires_at=timezone.now() + timezone.timedelta(minutes=10),
        )
        res = self.client.post(
            '/api/auth/resend-otp/',
            {'otp_token': str(otp.challenge_token), 'device_id': 'dev-sec-1'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(res.data.get('code'), 'OTP_COOLDOWN')

    def test_f08_mask_email_hides_pii_for_logs(self):
        self.assertEqual(mask_email('amina.said@jementore.fr'), 'a***d@jementore.fr')
        self.assertEqual(mask_email('ab@test.km'), 'a*@test.km')
        self.assertEqual(mask_email('x@test.km'), '*@test.km')
