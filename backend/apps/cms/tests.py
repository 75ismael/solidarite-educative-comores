from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.cms.models import BoardMember, HeroSlide, KeyMetric, SiteSettings

User = get_user_model()


class SiteSettingsCmsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='cms_admin',
            email='cms_admin@test.km',
            password='password123',
            role=User.Role.ADMIN,
            email_verified=True,
        )
        self.volunteer = User.objects.create_user(
            username='cms_vol',
            email='cms_vol@test.km',
            password='password123',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )

    def test_public_can_read_site_settings(self):
        res = self.client.get('/api/cms/settings/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('hero_title', res.data)
        self.assertIn('director_name', res.data)
        self.assertIn('about_title', res.data)

    def test_only_cms_manager_can_update_site_settings(self):
        self.client.force_authenticate(user=self.volunteer)
        res_forbidden = self.client.patch(
            '/api/cms/settings/manage/',
            {'director_name': 'Pirate'},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res_ok = self.client.patch(
            '/api/cms/settings/manage/',
            {
                'hero_title': 'Nouveau titre CMS',
                'director_name': 'Nassur Ali',
                'director_role': 'Directeur Général',
                'director_photo': '/images/hero-mentoring.jpg',
                'director_quote': 'Tous unis pour la réussite scolaire.',
            },
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        settings_obj = SiteSettings.get_solo()
        self.assertEqual(settings_obj.hero_title, 'Nouveau titre CMS')
        self.assertEqual(settings_obj.director_name, 'Nassur Ali')
        self.assertEqual(settings_obj.director_photo, '/images/hero-mentoring.jpg')

    def test_key_metric_persists_image_url(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/cms/metrics/manage/',
            {
                'label': 'Élèves actifs',
                'value': '200',
                'icon': 'Users',
                'image_url': '/images/student-success.jpg',
                'description': 'Suivi régulier',
                'order': 1,
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        metric = KeyMetric.objects.get(pk=res.data['id'])
        self.assertEqual(metric.image_url, '/images/student-success.jpg')

    def test_board_member_appointment_auto_marks_member_and_serves_public(self):
        self.assertFalse(self.volunteer.is_association_member)
        self.volunteer.avatar_url = '/images/mentors-community.jpg'
        self.volunteer.save(update_fields=['avatar_url'])
        self.client.force_authenticate(user=self.admin)
        res_create = self.client.post(
            '/api/cms/board/manage/',
            {
                'user': self.volunteer.id,
                'position': BoardMember.Position.SECRETARY,
                'pole': 'Secrétariat général',
                'mandate_period': '2026–2028',
                'bio': 'Coordination administrative.',
                'order': 1,
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        self.volunteer.refresh_from_db()
        self.assertTrue(self.volunteer.is_association_member)
        self.assertEqual(res_create.data['effective_title'], 'Secrétaire général(e)')
        self.assertEqual(res_create.data['effective_photo_url'], '/images/mentors-community.jpg')

        # Lecture publique anonyme du Bureau
        self.client.force_authenticate(user=None)
        res_public = self.client.get('/api/cms/board/')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_public.data), 1)
        self.assertEqual(res_public.data[0]['position'], BoardMember.Position.SECRETARY)
        self.assertEqual(res_public.data[0]['effective_photo_url'], '/images/mentors-community.jpg')

    def test_board_member_pyramid_levels_and_territories(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/cms/board/manage/',
            {
                'display_name': 'Amina Hassan',
                'governance_level': BoardMember.GovernanceLevel.VILLAGE,
                'position': BoardMember.Position.VILLAGE_REFERENT,
                'country': 'Comores',
                'island': 'Ngazidja',
                'village': 'Moroni',
                'mandate_period': '2026–2028',
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['governance_level'], BoardMember.GovernanceLevel.VILLAGE)
        self.assertEqual(res.data['governance_level_display'], '4. Village / Localité')
        self.assertEqual(res.data['country'], 'Comores')
        self.assertEqual(res.data['island'], 'Ngazidja')
        self.assertEqual(res.data['village'], 'Moroni')

    def test_hero_slides_crud_and_public_list(self):
        self.client.force_authenticate(user=self.admin)
        s1 = self.client.post(
            '/api/cms/slides/manage/',
            {
                'badge': 'Slide 1',
                'title': 'Premier titre sur photo',
                'subtitle': 'Description du premier visuel',
                'image_url': '/images/hero-mentoring.jpg',
                'order': 1,
                'is_active': True,
            },
            format='json',
        )
        s2 = self.client.post(
            '/api/cms/slides/manage/',
            {
                'badge': 'Slide 2',
                'title': 'Deuxième titre différent',
                'subtitle': 'Autre texte sur la deuxième photo',
                'image_url': '/images/collaborative-learning.jpg',
                'order': 2,
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(s1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(s2.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=None)
        res_public = self.client.get('/api/cms/slides/')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_public.data), 2)
        self.assertEqual(res_public.data[1]['title'], 'Deuxième titre différent')

    def test_impact_report_pdf_returns_valid_pdf_binary(self):
        self.client.force_authenticate(user=None)
        res = self.client.get('/api/cms/impact-report/pdf/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertIn('rapport-impact-jementore.pdf', res['Content-Disposition'])
        self.assertTrue(res.content.startswith(b'%PDF-1.4'))
        self.assertIn(b'%%EOF', res.content[-32:])
        self.assertIn(b'Rapport Synthetique d\'Impact', res.content)
