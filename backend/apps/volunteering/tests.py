from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import VolunteerProfile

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
