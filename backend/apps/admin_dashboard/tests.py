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
