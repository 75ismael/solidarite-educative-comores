from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import VolunteerProfile, PublicMission, MissionApplication
from apps.accounts.models import EmailConfirmationToken
from apps.pedagogy.models import Subject

User = get_user_model()


class VolunteerVerificationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.coordinator = User.objects.create_user(
            email='coord_vol@test.km',
            username='coord_vol',
            password='password123',
            role=User.Role.COORDINATOR,
            email_verified=True,
        )
        self.volunteer_user = User.objects.create_user(
            email='mentor_pending@test.km',
            username='mentor_pending',
            password='password123',
            first_name='Amina',
            last_name='Bénévole',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.profile = VolunteerProfile.objects.create(
            user=self.volunteer_user,
            verification_status=VolunteerProfile.VerificationStatus.PENDING,
        )

    def test_volunteer_cannot_self_verify_or_patch_other_profile(self):
        self.client.force_authenticate(user=self.volunteer_user)

        # Tentative via /profile/me/ ignorée (verification_status reste read_only pour le bénévole)
        me_res = self.client.put(
            '/api/volunteering/profile/me/',
            {'verification_status': 'VERIFIED', 'experience': '5 ans'},
            format='json',
        )
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.verification_status, VolunteerProfile.VerificationStatus.PENDING)

        # Tentative directe sur /profiles/<id>/ -> 403
        detail_res = self.client.patch(
            f'/api/volunteering/profiles/{self.profile.id}/',
            {'verification_status': 'VERIFIED'},
            format='json',
        )
        self.assertEqual(detail_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_coordinator_validation_persists_in_database(self):
        self.client.force_authenticate(user=self.coordinator)

        res = self.client.patch(
            f'/api/volunteering/profiles/{self.profile.id}/',
            {'verification_status': 'VERIFIED'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['verification_status'], 'VERIFIED')

        self.profile.refresh_from_db()
        self.volunteer_user.refresh_from_db()
        self.assertEqual(self.profile.verification_status, VolunteerProfile.VerificationStatus.VERIFIED)
        self.assertTrue(self.volunteer_user.is_verified)

        # Rechargement de la liste comme lors d'un retour sur l'interface
        list_res = self.client.get('/api/volunteering/profiles/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        items = list_res.data.get('results', list_res.data)
        self.assertEqual(items[0]['verification_status'], 'VERIFIED')


class MentorOnboardingAndMissionApplicationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.subject, _ = Subject.objects.get_or_create(name='Mathématiques')
        self.mission = PublicMission.objects.create(
            title='Tutorat Mathématiques Collège',
            subject=self.subject,
            school_level='Collège',
            island='Grande Comore (Ngazidja)',
            city='Moroni',
            description='Soutien hebdomadaire en maths.',
        )

    def test_simplified_registration_confirm_email_profile_setup_and_direct_application(self):
        # 1. Inscription mentor simplifiée (nom, prénom, email, mot de passe uniquement)
        reg_res = self.client.post(
            '/api/auth/register/',
            {
                'first_name': 'Salim',
                'last_name': 'Msa',
                'email': 'salim.mentor@test.km',
                'password': 'password123',
                'role': 'VOLUNTEER',
                'device_id': 'dev-mentor-1',
            },
            format='json',
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(reg_res.data['user']['email_verified'])
        self.assertFalse(reg_res.data['user']['mentor_profile_completed'])

        # 2. Confirmation de l'e-mail -> mentor_profile_completed toujours False (doit configurer son profil)
        token_obj = EmailConfirmationToken.objects.get(user__email='salim.mentor@test.km')
        confirm_res = self.client.post(
            '/api/auth/confirm-email/',
            {'token': str(token_obj.token), 'device_id': 'dev-mentor-1'},
            format='json',
        )
        self.assertEqual(confirm_res.status_code, status.HTTP_200_OK)
        self.assertTrue(confirm_res.data['user']['email_verified'])
        self.assertFalse(confirm_res.data['user']['mentor_profile_completed'])

        # 3. Configuration complète du profil mentor
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {confirm_res.data['access']}")
        self.client.patch(
            '/api/auth/me/',
            {'phone': '+269 331 22 33', 'island': 'NGAZIDJA', 'city': 'Moroni'},
            format='json',
        )
        self.client.post('/api/auth/sign-safeguarding/', format='json')
        self.client.put(
            '/api/volunteering/profile/me/',
            {
                'subjects_ids': [self.subject.id],
                'levels_can_teach': 'COLLEGE',
                'availabilities': 'Samedi matin',
                'hours_per_week': 2,
            },
            format='json',
        )

        me_res = self.client.get('/api/auth/me/')
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertTrue(me_res.data['mentor_profile_completed'])

        # 4. Candidature directe à une mission (sans motivation obligatoire) + blocage doublon en français
        app_res = self.client.post(
            '/api/volunteering/applications/',
            {'mission': self.mission.id},
            format='json',
        )
        self.assertEqual(app_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(app_res.data['mission'], self.mission.id)

        dup_res = self.client.post(
            '/api/volunteering/applications/',
            {'mission': self.mission.id},
            format='json',
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('déjà postulé', str(dup_res.data))

    def test_public_mission_publish_endpoint_creates_and_lists_mission(self):
        payload = {
            'publisher_type': 'ORGANIZATION',
            'organization_type': 'PUBLIC_SCHOOL',
            'individual_role': '',
            'published_by': 'Mme Fatima Bacar',
            'organization_name': 'Collège de Moroni Sud',
            'organization_description': 'Établissement partenaire engagé.',
            'contact_email': 'direction@moronisud.km',
            'contact_phone': '+269 321 00 00',
            'title': 'Tutorat Mathématiques 3ème',
            'subject': self.subject.id,
            'school_level': 'Collège (6e à 3e)',
            'island': 'Grande Comore (Ngazidja)',
            'city': 'Moroni',
            'format': 'EITHER',
            'mentors_needed': 3,
            'expected_commitment': '2h par semaine',
            'description': 'Accompagnement hebdomadaire pour la préparation au Brevet.',
            'activity_type': 'Soutien scolaire & Tutorat',
            'target_public': 'Élèves – Collège (6e à 3e)',
            'status': 'OPEN',
        }
        create_res = self.client.post('/api/volunteering/missions/', payload, format='json')
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        mission_id = create_res.data['id']
        # F-02 : une soumission anonyme est forcée en PENDING jusqu'à modération
        self.assertEqual(create_res.data['status'], PublicMission.Status.PENDING)

        list_res = self.client.get('/api/volunteering/missions/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        items = list_res.data.get('results', list_res.data)
        self.assertFalse(any(m['id'] == mission_id for m in items))

        # Validation par un coordinateur -> devient visible publiquement
        coordinator = User.objects.create_user(
            username='mission_coord',
            email='mission_coord@test.km',
            password='password123',
            role=User.Role.COORDINATOR,
            email_verified=True,
        )
        self.client.force_authenticate(user=coordinator)
        approve_res = self.client.patch(
            f'/api/volunteering/missions/{mission_id}/',
            {'status': 'OPEN'},
            format='json',
        )
        self.assertEqual(approve_res.status_code, status.HTTP_200_OK)
        self.assertEqual(approve_res.data['status'], PublicMission.Status.OPEN)

        self.client.force_authenticate(user=None)
        list_after = self.client.get('/api/volunteering/missions/')
        items_after = list_after.data.get('results', list_after.data)
        self.assertTrue(any(m['id'] == mission_id for m in items_after))

    def test_volunteer_certificate_pdf_requires_auth_and_returns_valid_pdf(self):
        unauth = self.client.get('/api/volunteering/certificate/pdf/')
        self.assertEqual(unauth.status_code, status.HTTP_401_UNAUTHORIZED)

        volunteer = User.objects.create_user(
            username='cert_vol',
            email='cert_vol@test.km',
            password='password123',
            first_name='Youssouf',
            last_name='Mchangama',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.client.force_authenticate(user=volunteer)
        res = self.client.get('/api/volunteering/certificate/pdf/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertIn('attestation-engagement-jementore.pdf', res['Content-Disposition'])
        self.assertTrue(res.content.startswith(b'%PDF-1.4'))
        self.assertIn(b'%%EOF', res.content[-32:])
        self.assertIn(b'ATTESTATION D\'ENGAGEMENT CITOYEN', res.content)
        self.assertIn(b'Youssouf Mchangama', res.content)

    def test_application_rejects_missing_or_closed_mission_with_clear_french_message(self):
        volunteer = User.objects.create_user(
            username='app_err_vol',
            email='app_err_vol@test.km',
            password='password123',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.client.force_authenticate(user=volunteer)

        missing_res = self.client.post(
            '/api/volunteering/applications/',
            {'mission': 999999},
            format='json',
        )
        self.assertEqual(missing_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("n'existe plus", str(missing_res.data))

        closed_mission = PublicMission.objects.create(
            title='Mission clôturée',
            subject=self.subject,
            school_level='Lycée',
            island='Anjouan (Ndzuwani)',
            description='Mission déjà clôturée.',
            status=PublicMission.Status.CLOSED,
        )
        closed_res = self.client.post(
            '/api/volunteering/applications/',
            {'mission': closed_mission.id},
            format='json',
        )
        self.assertEqual(closed_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("n'est plus ouverte", str(closed_res.data))
