import tempfile
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import AdminAuditLog

User = get_user_model()


class AdminDashboardAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='admin_ctrl@test.km',
            username='admin_ctrl',
            password='password123',
            first_name='Admin',
            last_name='Système',
            role=User.Role.ADMIN,
            email_verified=True,
        )
        self.tech = User.objects.create_user(
            email='tech_ctrl@test.km',
            username='tech_ctrl',
            password='password123',
            first_name='Tech',
            last_name='Ops',
            role=User.Role.TECH,
            email_verified=True,
        )
        self.coordinator = User.objects.create_user(
            email='coord_ctrl@test.km',
            username='coord_ctrl',
            password='password123',
            first_name='Coord',
            last_name='User',
            role=User.Role.COORDINATOR,
            email_verified=True,
        )
        self.parent = User.objects.create_user(
            email='parent_ctrl@test.km',
            username='parent_ctrl',
            password='password123',
            first_name='Parent',
            last_name='User',
            role=User.Role.PARENT,
            email_verified=True,
        )

    def test_permissions_restricted_to_admin_and_tech(self):
        # Anonyme -> 401
        res = self.client.get('/api/admin-dashboard/stats/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Parent et Coordinateur -> 403
        for user in (self.parent, self.coordinator):
            self.client.force_authenticate(user=user)
            res = self.client.get('/api/admin-dashboard/stats/')
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        # TECH et ADMIN -> 200
        for user in (self.tech, self.admin):
            self.client.force_authenticate(user=user)
            res = self.client.get('/api/admin-dashboard/stats/')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertTrue(res.data['database']['ok'])
            self.assertEqual(res.data['platform']['runtime_mode'], 'systemd')

    def test_services_and_whitelisted_actions(self):
        self.client.force_authenticate(user=self.tech)

        fake_show = (
            'Id=nginx.service\n'
            'LoadState=loaded\n'
            'ActiveState=active\n'
            'SubState=running\n'
            'Description=A high performance web server\n'
            'MainPID=1234\n'
            'MemoryCurrent=2097152\n'
            'ExecMainStartTimestamp=Mon 2026-12-14 08:00:00 EAT\n'
        )

        with patch('apps.admin_dashboard.services.shutil.which', return_value='/bin/systemctl'), patch(
            'apps.admin_dashboard.services._run_cmd',
            return_value=SimpleNamespace(returncode=0, stdout=fake_show, stderr=''),
        ):
            res = self.client.get('/api/admin-dashboard/services/')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertTrue(res.data['available'])
            self.assertTrue(any(s['name'] == 'nginx' and s['active_state'] == 'active' for s in res.data['services']))

            # Action interdite -> 400 + audit ERROR
            bad_res = self.client.post(
                '/api/admin-dashboard/action/',
                {'service': 'nginx; rm -rf /', 'action': 'restart'},
                format='json',
            )
            self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

            bad_action = self.client.post(
                '/api/admin-dashboard/action/',
                {'service': 'nginx', 'action': 'stop'},
                format='json',
            )
            self.assertEqual(bad_action.status_code, status.HTTP_400_BAD_REQUEST)

            # Action autorisée -> 200 + audit OK
            ok_res = self.client.post(
                '/api/admin-dashboard/action/',
                {'service': 'nginx', 'action': 'reload'},
                format='json',
            )
            self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
            self.assertTrue(ok_res.data['ok'])

        self.assertTrue(
            AdminAuditLog.objects.filter(action='service.reload', target='nginx', status='OK').exists()
        )

    def test_logs_file_filtering_and_journal_mock(self):
        self.client.force_authenticate(user=self.admin)

        with tempfile.NamedTemporaryFile('w+', encoding='utf-8', delete=True) as tmp:
            tmp.write('2026-12-14 INFO Démarrage serveur\n')
            tmp.write('2026-12-14 ERROR Échec connexion SMTP\n')
            tmp.write('2026-12-14 WARNING Latence élevée\n')
            tmp.flush()

            with patch.dict('os.environ', {'DASHBOARD_LOG_FILE': tmp.name}):
                res = self.client.get('/api/admin-dashboard/logs/?source=app&level=ERROR&lines=50')
                self.assertEqual(res.status_code, status.HTTP_200_OK)
                self.assertEqual(len(res.data['lines']), 1)
                self.assertIn('Échec connexion SMTP', res.data['lines'][0])

        with patch('apps.admin_dashboard.services.shutil.which', return_value='/bin/journalctl'), patch(
            'apps.admin_dashboard.services._run_cmd',
            return_value=SimpleNamespace(
                returncode=0,
                stdout='2026-12-14T10:00:00Z gunicorn INFO Listening\n2026-12-14T10:01:00Z gunicorn ERROR Boom\n',
                stderr='',
            ),
        ):
            jres = self.client.get('/api/admin-dashboard/logs/?source=journal&service=benevolat&level=ERROR')
            self.assertEqual(jres.status_code, status.HTTP_200_OK)
            self.assertEqual(len(jres.data['lines']), 1)
            self.assertIn('Boom', jres.data['lines'][0])

    def test_activity_overview_and_maintenance_audit(self):
        self.client.force_authenticate(user=self.admin)

        toggle = self.client.patch(
            '/api/cms/status/',
            {'maintenance_mode': True, 'estimated_duration': '15 minutes'},
            format='json',
        )
        self.assertEqual(toggle.status_code, status.HTTP_200_OK)
        self.assertTrue(toggle.data['maintenance_mode'])

        res = self.client.get('/api/admin-dashboard/activity/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['users']['total'], 4)
        self.assertEqual(len(res.data['users']['signups_by_day']), 14)
        self.assertIn('pedagogy', res.data)
        self.assertIn('volunteering', res.data)
        self.assertIn('cms', res.data)
        self.assertTrue(res.data['site_status']['maintenance_mode'])
        self.assertTrue(
            any(log['action'] == 'site.maintenance_toggle' for log in res.data['recent_audit_logs'])
        )

    def test_maintenance_optional_email_notifications(self):
        self.client.force_authenticate(user=self.admin)
        mail.outbox.clear()

        # 1. Sans notify_users -> aucun e-mail envoyé
        res_silent = self.client.patch(
            '/api/cms/status/',
            {'maintenance_mode': True, 'notify_users': False},
            format='json',
        )
        self.assertEqual(res_silent.status_code, status.HTTP_200_OK)
        self.assertEqual(res_silent.data['notified_users_count'], 0)
        self.assertEqual(len(mail.outbox), 0)

        # 2. Avec notify_users=True (mise en maintenance) -> 1 e-mail BCC aux 4 utilisateurs actifs
        res_on = self.client.patch(
            '/api/cms/status/',
            {'maintenance_mode': True, 'estimated_duration': '20 minutes', 'notify_users': True},
            format='json',
        )
        self.assertEqual(res_on.status_code, status.HTTP_200_OK)
        self.assertEqual(res_on.data['notified_users_count'], 4)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('Maintenance programmée', mail.outbox[0].subject)
        self.assertEqual(len(mail.outbox[0].bcc), 4)

        # 3. Avec notify_users=True (maintenance achevée) -> 1 e-mail BCC de remise en ligne
        res_off = self.client.patch(
            '/api/cms/status/',
            {'maintenance_mode': False, 'notify_users': True},
            format='json',
        )
        self.assertEqual(res_off.status_code, status.HTTP_200_OK)
        self.assertEqual(res_off.data['notified_users_count'], 4)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn('Maintenance achevée', mail.outbox[1].subject)


class PlatformAuditMiddlewareTests(TestCase):
    """Vérifie la traçabilité multi-rôles globale via PlatformAuditMiddleware et /audit/."""

    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            email='admin_audit@test.km',
            username='admin_audit',
            password='Password123!',
            first_name='Admin',
            last_name='Audit',
            role=User.Role.ADMIN,
            is_staff=True,
            email_verified=True,
        )
        self.volunteer = User.objects.create_user(
            email='benevole_audit@test.km',
            username='benevole_audit',
            password='Password123!',
            first_name='Salma',
            last_name='Bénévole',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.finance = User.objects.create_user(
            email='finance_audit@test.km',
            username='finance_audit',
            password='Password123!',
            first_name='Karim',
            last_name='Finance',
            role=User.Role.FINANCIAL_OFFICER,
            email_verified=True,
        )
        self.safeguarding = User.objects.create_user(
            email='safe_audit@test.km',
            username='safe_audit',
            password='Password123!',
            first_name='Nadia',
            last_name='Protection',
            role=User.Role.SAFEGUARDING_OFFICER,
            email_verified=True,
        )

    def test_volunteer_and_finance_writes_are_audited(self):
        self.client.force_authenticate(user=self.volunteer)
        vol_res = self.client.put(
            '/api/volunteering/profile/me/',
            {'bio': 'Mentor maths', 'availability_hours_per_week': 5},
            format='json',
        )
        self.assertEqual(vol_res.status_code, status.HTTP_200_OK)

        vol_log = AdminAuditLog.objects.filter(
            actor=self.volunteer, path='/api/volunteering/profile/me/'
        ).first()
        self.assertIsNotNone(vol_log)
        self.assertEqual(vol_log.actor_role, User.Role.VOLUNTEER)
        self.assertEqual(vol_log.http_method, 'PUT')
        self.assertEqual(vol_log.status_code, 200)
        self.assertEqual(vol_log.status, 'OK')

        self.client.force_authenticate(user=self.finance)
        fin_res = self.client.post(
            '/api/finance/donations/',
            {
                'donor_name': 'Donateur Audit',
                'donor_email': 'secret_donor@test.km',
                'amount': '75.00',
                'currency': 'EUR',
                'received_at': '2026-12-20',
            },
            format='json',
        )
        self.assertEqual(fin_res.status_code, status.HTTP_201_CREATED)

        fin_log = AdminAuditLog.objects.filter(
            actor=self.finance, path='/api/finance/donations/'
        ).first()
        self.assertIsNotNone(fin_log)
        self.assertEqual(fin_log.actor_role, User.Role.FINANCIAL_OFFICER)
        self.assertEqual(fin_log.http_method, 'POST')
        self.assertEqual(fin_log.status_code, 201)
        self.assertIn('currency=EUR', fin_log.details)
        self.assertNotIn('secret_donor@test.km', fin_log.details)

    def test_auth_failure_safeguarding_read_and_no_duplicate_service_audit(self):
        # 1. Échec de connexion -> journalisé sans fuite du mot de passe et avec email masqué
        fail_res = self.client.post(
            '/api/auth/login/',
            {'email': 'benevole_audit@test.km', 'password': 'WrongPassword999!'},
            format='json',
        )
        self.assertIn(fail_res.status_code, (400, 401))
        fail_log = AdminAuditLog.objects.filter(action='auth.login_failed').first()
        self.assertIsNotNone(fail_log)
        self.assertEqual(fail_log.actor_role, 'ANONYMOUS')
        self.assertEqual(fail_log.status, 'ERROR')
        self.assertNotIn('benevole_audit@test.km', fail_log.target)
        self.assertNotIn('WrongPassword999!', fail_log.details)

        # 2. Consultation confidentielle Safeguarding -> tracée même en GET 200
        self.client.force_authenticate(user=self.safeguarding)
        safe_res = self.client.get('/api/safeguarding/reports/')
        self.assertEqual(safe_res.status_code, status.HTTP_200_OK)
        safe_log = AdminAuditLog.objects.filter(
            actor=self.safeguarding, path='/api/safeguarding/reports/'
        ).first()
        self.assertIsNotNone(safe_log)
        self.assertEqual(safe_log.actor_role, User.Role.SAFEGUARDING_OFFICER)
        self.assertEqual(safe_log.http_method, 'GET')

        # 3. Aucun doublon lorsque record_admin_audit a déjà tracé l'action explicite
        self.client.force_authenticate(user=self.admin)
        with patch(
            'apps.admin_dashboard.services.shutil.which',
            return_value='/bin/systemctl',
        ), patch(
            'apps.admin_dashboard.services._run_cmd',
            return_value=SimpleNamespace(returncode=0, stdout='', stderr=''),
        ):
            svc_res = self.client.post(
                '/api/admin-dashboard/action/',
                {'service': 'gunicorn', 'action': 'reload'},
                format='json',
            )
        self.assertEqual(svc_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            AdminAuditLog.objects.filter(path='/api/admin-dashboard/action/').count(),
            1,
        )

    def test_audit_endpoint_filters_by_role_status_and_query(self):
        self.client.force_authenticate(user=self.volunteer)
        self.client.put(
            '/api/volunteering/profile/me/',
            {'bio': 'Filtre OK'},
            format='json',
        )
        self.client.force_authenticate(user=None)
        self.client.post(
            '/api/auth/login/',
            {'email': 'intrus@test.km', 'password': 'bad'},
            format='json',
        )

        self.client.force_authenticate(user=self.admin)
        res_vol = self.client.get('/api/admin-dashboard/audit/?role=VOLUNTEER&status=OK')
        self.assertEqual(res_vol.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_vol.data['results']), 1)
        self.assertEqual(res_vol.data['results'][0]['actor_role'], 'VOLUNTEER')

        res_err = self.client.get('/api/admin-dashboard/audit/?status=ERROR&q=login_failed')
        self.assertEqual(res_err.status_code, status.HTTP_200_OK)
        self.assertTrue(len(res_err.data['results']) >= 1)
        self.assertTrue(all(item['status'] == 'ERROR' for item in res_err.data['results']))
