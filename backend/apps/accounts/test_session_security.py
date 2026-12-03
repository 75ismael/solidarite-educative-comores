from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import PasswordResetToken, TrustedDevice
from apps.accounts.serializers import CustomTokenObtainPairSerializer

User = get_user_model()


class SessionSecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email='mentor@test.km',
            username='mentor_test',
            password='password123',
            first_name='Amina',
            last_name='Said',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.device_id = 'device-test-001'
        TrustedDevice.objects.create(user=self.user, device_id=self.device_id)

    def _login(self, remember_me=False):
        return self.client.post(
            '/api/auth/login/',
            {
                'email': 'mentor@test.km',
                'password': 'password123',
                'device_id': self.device_id,
                'remember_me': remember_me,
            },
            format='json',
        )

    def test_standard_session_lifetime_and_rotation_blacklist(self):
        res = self._login(remember_me=False)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(res.data['remember_me'])
        self.assertIn('session_expires_at', res.data)

        refresh_str = res.data['refresh']
        refresh_tok = RefreshToken(refresh_str)
        # Session standard <= 24h + petite marge
        delta_seconds = refresh_tok['exp'] - refresh_tok['iat']
        self.assertLessEqual(delta_seconds, 24 * 3600 + 5)
        self.assertEqual(refresh_tok['exp'], refresh_tok['session_max_exp'])

        # Refresh une première fois -> nouveau refresh, ancien blacklisté
        ref_res = self.client.post('/api/auth/refresh/', {'refresh': refresh_str}, format='json')
        self.assertEqual(ref_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', ref_res.data)
        self.assertIn('refresh', ref_res.data)
        self.assertNotEqual(ref_res.data['refresh'], refresh_str)

        # Réutiliser l'ancien refresh token doit être refusé (401)
        replay_res = self.client.post('/api/auth/refresh/', {'refresh': refresh_str}, format='json')
        self.assertEqual(replay_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_remember_me_session_lasts_7_days_and_caps_rotation(self):
        res = self._login(remember_me=True)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data['remember_me'])

        refresh_tok = RefreshToken(res.data['refresh'])
        delta_seconds = refresh_tok['exp'] - refresh_tok['iat']
        self.assertGreaterEqual(delta_seconds, 7 * 24 * 3600 - 5)
        self.assertLessEqual(delta_seconds, 7 * 24 * 3600 + 5)

        # Simuler un refresh avec un session_max_exp déjà expiré
        expired_tok = CustomTokenObtainPairSerializer.get_token(self.user, remember_me=True)
        expired_tok['session_max_exp'] = int((timezone.now() - timedelta(minutes=5)).timestamp())
        cap_res = self.client.post('/api/auth/refresh/', {'refresh': str(expired_tok)}, format='json')
        self.assertEqual(cap_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_refresh_token(self):
        res = self._login(remember_me=False)
        refresh_str = res.data['refresh']

        logout_res = self.client.post('/api/auth/logout/', {'refresh': refresh_str}, format='json')
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        ref_res = self.client.post('/api/auth/refresh/', {'refresh': refresh_str}, format='json')
        self.assertEqual(ref_res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_all_and_password_reset_revoke_existing_sessions(self):
        res1 = self._login(remember_me=True)
        res2 = self._login(remember_me=False)
        refresh1 = res1.data['refresh']
        refresh2 = res2.data['refresh']

        # logout-all révoque toutes les sessions actives
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res1.data['access']}")
        out_all = self.client.post('/api/auth/logout-all/', {}, format='json')
        self.assertEqual(out_all.status_code, status.HTTP_200_OK)
        self.client.credentials()

        self.assertEqual(
            self.client.post('/api/auth/refresh/', {'refresh': refresh1}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post('/api/auth/refresh/', {'refresh': refresh2}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Nouvelle session puis reset mot de passe -> session révoquée
        res3 = self._login(remember_me=True)
        reset_tok = PasswordResetToken.objects.create(
            user=self.user,
            expires_at=timezone.now() + timedelta(minutes=30),
        )
        reset_res = self.client.post(
            '/api/auth/password-reset/confirm/',
            {'token': str(reset_tok.token), 'new_password': 'newpassword123'},
            format='json',
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/api/auth/refresh/', {'refresh': res3.data['refresh']}, format='json').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
