from io import BytesIO
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from .models import Student, Subject, SupportRequest
from .normalization import build_student_dedup_key, normalize_phone

User = get_user_model()


class FamilyStudentIntakeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.math, _ = Subject.objects.get_or_create(name='Mathématiques', defaults={'category': 'Sciences'})
        self.french, _ = Subject.objects.get_or_create(name='Français', defaults={'category': 'Lettres'})

        self.coordinator = User.objects.create_user(
            email='coord_intake@test.km',
            username='coord_intake',
            password='Password123!',
            first_name='Amina',
            last_name='Coordinatrice',
            role=User.Role.COORDINATOR,
            email_verified=True,
        )
        self.authorized_volunteer = User.objects.create_user(
            email='vol_guichet@test.km',
            username='vol_guichet',
            password='Password123!',
            first_name='Salim',
            last_name='Accueil',
            role=User.Role.VOLUNTEER,
            is_verified=True,
            can_register_families=True,
            email_verified=True,
        )
        self.regular_volunteer = User.objects.create_user(
            email='vol_standard@test.km',
            username='vol_standard',
            password='Password123!',
            first_name='Nabil',
            last_name='Tuteur',
            role=User.Role.VOLUNTEER,
            is_verified=True,
            can_register_families=False,
            email_verified=True,
        )
        self.parent_user = User.objects.create_user(
            email='parent_simple@test.km',
            username='parent_simple',
            password='Password123!',
            first_name='Fatima',
            last_name='Parent',
            role=User.Role.PARENT,
            email_verified=True,
        )

    def test_phone_normalization_and_dedup_key(self):
        self.assertEqual(normalize_phone('332 14 55'), '+2693321455')
        self.assertEqual(normalize_phone('00269 332-14-55'), '+2693321455')
        self.assertEqual(normalize_phone('+269 332.14.55'), '+2693321455')
        self.assertEqual(normalize_phone('06 12 34 56 78'), '+33612345678')

        k1 = build_student_dedup_key('332 14 55', 'Amîna', 'Boina Said', '2026-2027')
        k2 = build_student_dedup_key('00269 332-14-55', 'amina', '  BOINA   saïd ', '2026/2027')
        self.assertEqual(k1, k2)

    def test_intake_permissions_block_unauthorized_roles(self):
        payload = {
            'parent_full_name': 'Halima Msa',
            'parent_phone': '332 14 55',
            'student_first_name': 'Ibrahim',
            'student_last_name': 'Msa',
            'school_level': 'COLLEGE',
            'grade': '4ème',
            'city': 'Moroni',
            'subjects_ids': [self.math.id],
        }

        self.client.force_authenticate(user=self.regular_volunteer)
        res_vol = self.client.post('/api/pedagogy/intake/', payload, format='json')
        self.assertEqual(res_vol.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.parent_user)
        res_parent = self.client.post('/api/pedagogy/intake/', payload, format='json')
        self.assertEqual(res_parent.status_code, status.HTTP_403_FORBIDDEN)

    def test_office_intake_without_email_traces_created_by_and_deduplicates(self):
        mail.outbox.clear()
        self.client.force_authenticate(user=self.authorized_volunteer)

        res1 = self.client.post(
            '/api/pedagogy/intake/',
            {
                'intake_channel': 'OFFICE',
                'parent_full_name': 'Maman Zainaba Ali',
                'parent_phone': '332 14 55',
                'parent_email': '',
                'student_first_name': 'Amîna',
                'student_last_name': 'Ali',
                'school_year': '2026-2027',
                'school_level': 'COLLEGE',
                'grade': '3ème',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'subjects_ids': [self.math.id, self.french.id],
                'difficulties_description': 'Besoin de soutien régulier en mathématiques et rédaction.',
            },
            format='json',
        )
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res1.data['parent_created'])
        self.assertTrue(res1.data['parent_email_placeholder'])
        self.assertFalse(res1.data['notifications_sent'])
        self.assertEqual(len(mail.outbox), 0)

        student = Student.objects.get(id=res1.data['student']['id'])
        self.assertEqual(student.created_by, self.authorized_volunteer)
        self.assertEqual(student.parent.created_by, self.authorized_volunteer)
        self.assertEqual(student.contact_phone_normalized, '+2693321455')
        req = SupportRequest.objects.get(id=res1.data['support_request']['id'])
        self.assertEqual(req.created_by, self.authorized_volunteer)
        self.assertEqual(req.intake_channel, 'OFFICE')

        # Même élève, même téléphone formaté différemment, même année scolaire -> 409 Doublon
        self.client.force_authenticate(user=self.coordinator)
        res_dup = self.client.post(
            '/api/pedagogy/intake/',
            {
                'intake_channel': 'PHONE',
                'parent_full_name': 'Zainaba Ali',
                'parent_phone': '00269 332-14-55',
                'student_first_name': 'amina',
                'student_last_name': 'ALI',
                'school_year': '2026/2027',
                'school_level': 'COLLEGE',
                'grade': '3ème',
                'city': 'Moroni',
                'subjects_ids': [self.math.id],
            },
            format='json',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(res_dup.data['code'], 'DUPLICATE_STUDENT')
        self.assertEqual(res_dup.data['existing_student']['anonymous_code'], student.anonymous_code)

        # Deuxième enfant de la même maman -> réutilise le compte parent existant
        res_sibling = self.client.post(
            '/api/pedagogy/intake/',
            {
                'intake_channel': 'OFFICE',
                'parent_full_name': 'Zainaba Ali',
                'parent_phone': '+269 332 14 55',
                'student_first_name': 'Youssouf',
                'student_last_name': 'Ali',
                'school_year': '2026-2027',
                'school_level': 'PRIMAIRE',
                'grade': 'CM2',
                'city': 'Moroni',
                'subjects_ids': [self.french.id],
            },
            format='json',
        )
        self.assertEqual(res_sibling.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res_sibling.data['parent_created'])
        self.assertEqual(res_sibling.data['student']['parent'], student.parent_id)

        # Même élève pour l'année scolaire suivante -> accepté (201)
        res_next_year = self.client.post(
            '/api/pedagogy/intake/',
            {
                'intake_channel': 'OFFICE',
                'parent_full_name': 'Zainaba Ali',
                'parent_phone': '+2693321455',
                'student_first_name': 'Amina',
                'student_last_name': 'Ali',
                'school_year': '2027-2028',
                'school_level': 'LYCEE',
                'grade': '2nde',
                'city': 'Moroni',
                'subjects_ids': [self.math.id],
            },
            format='json',
        )
        self.assertEqual(res_next_year.status_code, status.HTTP_201_CREATED)

    def test_bulk_csv_import_silences_notifications_by_default_and_deduplicates(self):
        mail.outbox.clear()
        self.client.force_authenticate(user=self.coordinator)

        csv_content = (
            'nom_parent;telephone;email_parent;prenom_eleve;nom_eleve;annee_scolaire;niveau;classe;ile;ville;matieres;difficultes\n'
            'Mariama Soilihi;334 56 78;mariama@test.km;Nassim;Soilihi;2026-2027;COLLEGE;5ème;NGAZIDJA;Moroni;Mathématiques, Français;Lacunes en géométrie\n'
            'Mariama Soilihi;+269 334-56-78;mariama@test.km;nassim;SOILIHI;2026/2027;COLLEGE;5ème;NGAZIDJA;Moroni;Mathématiques;Doublon dans le même CSV\n'
            'Saida Mze;06 11 22 33 44;;Farah;Mze;2026-2027;LYCEE;1ère;NDZUWANI;Mutsamudu;Mathématiques;Préparation bac\n'
            'Ligne Invalide;;;;;2026-2027;COLLEGE;;;;Mathématiques;\n'
        ).encode('utf-8')

        upload = SimpleUploadedFile('familles.csv', csv_content, content_type='text/csv')
        res = self.client.post(
            '/api/pedagogy/intake/import/',
            {'file': upload},
            format='multipart',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['total_rows'], 4)
        self.assertEqual(res.data['created_count'], 2)
        self.assertEqual(res.data['skipped_duplicates_count'], 1)
        self.assertEqual(res.data['error_count'], 1)
        self.assertFalse(res.data['send_welcome_notifications'])
        # Aucun e-mail/alerte en rafale pendant l'import massif par défaut
        self.assertEqual(len(mail.outbox), 0)

        # Avec la case explicite send_welcome_notifications=True sur l'import
        csv_explicit = (
            'nom_parent;telephone;email_parent;prenom_eleve;nom_eleve;annee_scolaire;niveau;classe;ile;ville;matieres;difficultes\n'
            'Khadija Abdou;339 99 00;khadija@test.km;Sami;Abdou;2026-2027;COLLEGE;6ème;MWALI;Fomboni;Français;Soutien lecture\n'
        ).encode('utf-8')
        upload2 = SimpleUploadedFile('familles_notif.csv', csv_explicit, content_type='text/csv')
        res_notif = self.client.post(
            '/api/pedagogy/intake/import/',
            {'file': upload2, 'send_welcome_notifications': 'true'},
            format='multipart',
        )
        self.assertEqual(res_notif.status_code, status.HTTP_200_OK)
        self.assertEqual(res_notif.data['created_count'], 1)
        self.assertTrue(res_notif.data['send_welcome_notifications'])
        self.assertGreater(len(mail.outbox), 0)

    def test_coordinator_intake_sends_activation_emails_to_parent_and_optional_student_for_platform_access(self):
        import re
        from urllib.parse import unquote

        mail.outbox.clear()
        self.client.force_authenticate(user=self.coordinator)

        # 1. Inscription via coordination avec e-mail parent + e-mail enfant optionnel + notifications activées
        res = self.client.post(
            '/api/pedagogy/intake/',
            {
                'intake_channel': 'OFFICE',
                'parent_full_name': 'Halima Soilihi',
                'parent_phone': '+269 335 44 55',
                'parent_email': 'halima.parent@test.km',
                'student_first_name': 'Youssouf',
                'student_last_name': 'Soilihi',
                'student_email': 'youssouf.eleve@test.km',
                'school_year': '2026-2027',
                'school_level': 'LYCEE',
                'grade': '1ère',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'subjects_ids': [self.math.id, self.french.id],
                'difficulties_description': 'Préparation au baccalauréat scientifique.',
                'send_welcome_notifications': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['parent_created'])
        self.assertTrue(res.data['student_account_created'])
        self.assertTrue(res.data['notifications_sent'])

        anon_code = res.data['student']['anonymous_code']
        parent = User.objects.get(email='halima.parent@test.km')
        student_user = User.objects.get(email='youssouf.eleve@test.km')
        student = Student.objects.get(anonymous_code=anon_code)

        self.assertEqual(parent.role, User.Role.PARENT)
        self.assertEqual(student_user.role, User.Role.STUDENT)
        self.assertFalse(parent.email_verified)
        self.assertFalse(student_user.email_verified)
        self.assertFalse(parent.has_usable_password())
        self.assertFalse(student_user.has_usable_password())
        self.assertEqual(student.parent_id, parent.id)
        self.assertEqual(student.student_user_id, student_user.id)

        # Vérifier que le parent ET l'enfant ont reçu leur lien d'activation signé
        parent_activation_mail = next(
            (m for m in mail.outbox if 'halima.parent@test.km' in m.to and '/confirmer-inscription?token=' in m.body),
            None,
        )
        student_activation_mail = next(
            (m for m in mail.outbox if 'youssouf.eleve@test.km' in m.to and '/confirmer-inscription?token=' in m.body),
            None,
        )
        self.assertIsNotNone(parent_activation_mail)
        self.assertIsNotNone(student_activation_mail)

        parent_token = unquote(re.search(r'/confirmer-inscription\?token=([^\s"<]+)', parent_activation_mail.body).group(1))
        student_token = unquote(re.search(r'/confirmer-inscription\?token=([^\s"<]+)', student_activation_mail.body).group(1))
        self.assertIn(':', parent_token)
        self.assertIn(':', student_token)

        # 2. Le parent confirme son e-mail, définit son mot de passe et accède à la plateforme
        self.client.force_authenticate(user=None)
        self.client.credentials()
        p_check = self.client.post('/api/auth/confirm-email/', {'token': parent_token}, format='json')
        self.assertEqual(p_check.status_code, status.HTTP_200_OK)
        self.assertTrue(p_check.data['requires_password_setup'])

        p_confirm = self.client.post(
            '/api/auth/confirm-email/',
            {
                'token': parent_token,
                'password': 'ParentPassword2027',
                'confirm_password': 'ParentPassword2027',
                'device_id': 'dev-parent-coord',
            },
            format='json',
        )
        self.assertEqual(p_confirm.status_code, status.HTTP_200_OK)
        self.assertTrue(p_confirm.data['user']['email_verified'])
        self.assertIn('access', p_confirm.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {p_confirm.data['access']}")
        p_students = self.client.get('/api/pedagogy/students/')
        self.assertEqual(p_students.status_code, status.HTTP_200_OK)
        p_items = p_students.data.get('results', p_students.data)
        self.assertTrue(any(s['anonymous_code'] == anon_code for s in p_items))

        # 3. L'enfant confirme son e-mail, définit son mot de passe et accède à son espace élève
        self.client.force_authenticate(user=None)
        self.client.credentials()
        s_check = self.client.post('/api/auth/confirm-email/', {'token': student_token}, format='json')
        self.assertEqual(s_check.status_code, status.HTTP_200_OK)
        self.assertTrue(s_check.data['requires_password_setup'])

        s_confirm = self.client.post(
            '/api/auth/confirm-email/',
            {
                'token': student_token,
                'password': 'ElevePassword2027',
                'confirm_password': 'ElevePassword2027',
                'device_id': 'dev-eleve-coord',
            },
            format='json',
        )
        self.assertEqual(s_confirm.status_code, status.HTTP_200_OK)
        self.assertTrue(s_confirm.data['user']['email_verified'])
        self.assertEqual(s_confirm.data['user']['role'], User.Role.STUDENT)
        self.assertIn('access', s_confirm.data)

        # L'enfant ne voit que son propre dossier et sa demande (scoping préservé)
        other_student = Student.objects.create(
            first_name='Autre',
            last_name='Eleve',
            school_level='COLLEGE',
            grade='4ème',
            island='NGAZIDJA',
            city='Moroni',
            parent=self.parent_user,
            parental_consent_granted=True,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {s_confirm.data['access']}")
        s_students = self.client.get('/api/pedagogy/students/')
        self.assertEqual(s_students.status_code, status.HTTP_200_OK)
        s_items = s_students.data.get('results', s_students.data)
        self.assertTrue(any(s['anonymous_code'] == anon_code for s in s_items))
        self.assertFalse(any(s['anonymous_code'] == other_student.anonymous_code for s in s_items))

        s_requests = self.client.get('/api/pedagogy/requests/')
        self.assertEqual(s_requests.status_code, status.HTTP_200_OK)
        req_items = s_requests.data.get('results', s_requests.data)
        self.assertTrue(any(r['student'] == student.id for r in req_items))

        # 4. Sans e-mail enfant, seul le compte parent est créé et activable
        mail.outbox.clear()
        self.client.credentials()
        self.client.force_authenticate(user=self.coordinator)
        res_parent_only = self.client.post(
            '/api/pedagogy/intake/',
            {
                'intake_channel': 'OFFICE',
                'parent_full_name': 'Nadia Bacar',
                'parent_phone': '+269 336 77 88',
                'parent_email': 'nadia.parent@test.km',
                'student_first_name': 'Salma',
                'student_last_name': 'Bacar',
                'student_email': '',
                'school_year': '2026-2027',
                'school_level': 'COLLEGE',
                'grade': '3ème',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'subjects_ids': [self.math.id],
                'send_welcome_notifications': True,
            },
            format='json',
        )
        self.assertEqual(res_parent_only.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res_parent_only.data['parent_created'])
        self.assertFalse(res_parent_only.data['student_account_created'])
        self.assertIsNone(Student.objects.get(id=res_parent_only.data['student']['id']).student_user_id)
        self.assertTrue(
            any('nadia.parent@test.km' in m.to and '/confirmer-inscription?token=' in m.body for m in mail.outbox)
        )


class PublicSupportRequestActivationTests(TestCase):
    def setUp(self):
        from django.core.cache import cache

        cache.clear()
        self.client = APIClient()
        self.math, _ = Subject.objects.get_or_create(
            name='Mathématiques',
            defaults={'category': 'Sciences', 'is_active': True},
        )
        self.existing_parent = User.objects.create_user(
            email='parent_existant@test.km',
            username='parent_existant',
            password='Password123!',
            first_name='Mounira',
            last_name='Said',
            role=User.Role.PARENT,
            email_verified=True,
        )

    def test_check_email_detects_existing_and_new_accounts(self):
        res_exists = self.client.post(
            '/api/auth/check-email/',
            {'email': '  PARENT_EXISTANT@test.km '},
            format='json',
        )
        self.assertEqual(res_exists.status_code, status.HTTP_200_OK)
        self.assertTrue(res_exists.data['exists'])

        res_new = self.client.post(
            '/api/auth/check-email/',
            {'email': 'nouveau.parent@test.km'},
            format='json',
        )
        self.assertEqual(res_new.status_code, status.HTTP_200_OK)
        self.assertFalse(res_new.data['exists'])

    def test_check_email_drf_throttling(self):
        from django.test import override_settings
        from rest_framework.throttling import ScopedRateThrottle
        from apps.accounts.views import CheckEmailView

        self.assertEqual(CheckEmailView.throttle_scope, 'auth')
        with override_settings(
            REST_FRAMEWORK={
                'DEFAULT_AUTHENTICATION_CLASSES': (
                    'rest_framework_simplejwt.authentication.JWTAuthentication',
                ),
                'DEFAULT_THROTTLE_CLASSES': (
                    'rest_framework.throttling.ScopedRateThrottle',
                ),
                'DEFAULT_THROTTLE_RATES': {
                    'auth': '2/min',
                },
            }
        ):
            # Force reload of throttle rates on ScopedRateThrottle
            old_rates = ScopedRateThrottle.THROTTLE_RATES
            ScopedRateThrottle.THROTTLE_RATES = {'auth': '2/min'}
            try:
                r1 = self.client.post('/api/auth/check-email/', {'email': 'a@test.km'}, format='json')
                r2 = self.client.post('/api/auth/check-email/', {'email': 'b@test.km'}, format='json')
                r3 = self.client.post('/api/auth/check-email/', {'email': 'c@test.km'}, format='json')
                self.assertEqual(r1.status_code, status.HTTP_200_OK)
                self.assertEqual(r2.status_code, status.HTTP_200_OK)
                self.assertEqual(r3.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
            finally:
                ScopedRateThrottle.THROTTLE_RATES = old_rates

    def test_public_request_without_password_creates_pending_parent_sends_48h_link_and_activates_with_password(self):
        import re
        from urllib.parse import unquote
        from django.utils import timezone
        from apps.accounts.models import EmailConfirmationToken

        mail.outbox.clear()

        # 1. E-mail déjà existant refusé en création publique (409)
        conflict_res = self.client.post(
            '/api/pedagogy/public-request/',
            {
                'parent_full_name': 'Mounira Said',
                'parent_email': 'parent_existant@test.km',
                'parent_phone': '+269 321 00 00',
                'student_first_name': 'Nassim',
                'student_last_name': 'Said',
                'school_level': 'COLLEGE',
                'grade': '3ème',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'subjects_ids': [self.math.id],
                'difficulties_description': 'Besoin de soutien en algèbre pour préparer le brevet.',
                'parental_consent_granted': True,
            },
            format='json',
        )
        self.assertEqual(conflict_res.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(conflict_res.data['code'], 'EMAIL_EXISTS')

        # 2. Nouvel e-mail sans mot de passe -> compte parent en attente + élève rattaché + e-mail 48h
        res = self.client.post(
            '/api/pedagogy/public-request/',
            {
                'parent_full_name': 'Fatima Mohamed',
                'parent_email': 'fatima.nouvelle@test.km',
                'parent_phone': '+269 321 11 22',
                'student_first_name': 'Amina',
                'student_last_name': 'Mohamed',
                'school_level': 'COLLEGE',
                'grade': '4ème',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'subjects_ids': [self.math.id],
                'format_preference': 'REMOTE',
                'urgency': 'EXAM',
                'difficulties_description': 'Difficultés en calcul littéral et géométrie depuis ce trimestre.',
                'parental_consent_granted': True,
                'device_id': 'dev-parent-1',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['requires_activation'])
        self.assertEqual(res.data['activation_expiry_hours'], 48)
        anon_code = res.data['student']['anonymous_code']
        self.assertTrue(anon_code.startswith('ELV-'))

        parent = User.objects.get(email='fatima.nouvelle@test.km')
        self.assertEqual(parent.role, User.Role.PARENT)
        self.assertFalse(parent.email_verified)
        self.assertFalse(parent.has_usable_password())

        student = Student.objects.get(anonymous_code=anon_code)
        self.assertEqual(student.parent_id, parent.id)
        self.assertTrue(SupportRequest.objects.filter(student=student, requested_by=parent).exists())

        token_obj = EmailConfirmationToken.objects.filter(user=parent).first()
        self.assertIsNotNone(token_obj)
        hours_remaining = (token_obj.expires_at - timezone.now()).total_seconds() / 3600.0
        self.assertGreater(hours_remaining, 47.0)
        self.assertLessEqual(hours_remaining, 48.1)

        # 3. Renvoi du lien d'activation (1er envoi OK, 2e envoi dans les 60s bloqué en 429)
        mail.outbox.clear()
        resend_ok = self.client.post(
            '/api/auth/resend-activation/',
            {'email': 'fatima.nouvelle@test.km', 'device_id': 'dev-parent-1'},
            format='json',
        )
        self.assertEqual(resend_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(resend_ok.data['cooldown_seconds'], 60)
        self.assertGreaterEqual(len(mail.outbox), 1)

        resend_throttled = self.client.post(
            '/api/auth/resend-activation/',
            {'email': 'fatima.nouvelle@test.km', 'device_id': 'dev-parent-1'},
            format='json',
        )
        self.assertEqual(resend_throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertEqual(resend_throttled.data['code'], 'RESEND_COOLDOWN')
        self.assertGreater(resend_throttled.data['retry_after_seconds'], 0)

        # Extraire le jeton signé du dernier e-mail d'activation
        activation_email = mail.outbox[-1]
        match = re.search(r'/confirmer-inscription\?token=([^\s"<]+)', activation_email.body)
        self.assertIsNotNone(match)
        signed_token = unquote(match.group(1))
        self.assertIn(':', signed_token)

        # 4. Vérification du lien -> demande la création du mot de passe sans consommer le jeton
        step1 = self.client.post(
            '/api/auth/confirm-email/',
            {'token': signed_token, 'device_id': 'dev-parent-1'},
            format='json',
        )
        self.assertEqual(step1.status_code, status.HTTP_200_OK)
        self.assertTrue(step1.data['requires_password_setup'])
        self.assertEqual(step1.data['email'], 'fatima.nouvelle@test.km')

        # 5. Définition du mot de passe -> activation du compte, connexion JWT et élève toujours rattaché
        step2 = self.client.post(
            '/api/auth/confirm-email/',
            {
                'token': signed_token,
                'password': 'MonSuperMotDePasse2026',
                'confirm_password': 'MonSuperMotDePasse2026',
                'device_id': 'dev-parent-1',
            },
            format='json',
        )
        self.assertEqual(step2.status_code, status.HTTP_200_OK)
        self.assertIn('access', step2.data)
        self.assertTrue(step2.data['user']['email_verified'])

        parent.refresh_from_db()
        self.assertTrue(parent.email_verified)
        self.assertTrue(parent.has_usable_password())

        # L'élève reste bien rattaché et visible dans l'espace parent (et scoping préservé)
        other_student = Student.objects.create(
            first_name='Autre',
            last_name='Eleve',
            school_level='COLLEGE',
            grade='5ème',
            island='NGAZIDJA',
            city='Moroni',
            parent=self.existing_parent,
            parental_consent_granted=True,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {step2.data['access']}")
        students_res = self.client.get('/api/pedagogy/students/')
        self.assertEqual(students_res.status_code, status.HTTP_200_OK)
        student_items = students_res.data.get('results', students_res.data)
        self.assertTrue(any(s['anonymous_code'] == anon_code for s in student_items))
        self.assertFalse(any(s['anonymous_code'] == other_student.anonymous_code for s in student_items))

        # Connexion classique possible avec le mot de passe défini
        self.client.credentials()
        login_res = self.client.post(
            '/api/auth/login/',
            {
                'email': 'fatima.nouvelle@test.km',
                'password': 'MonSuperMotDePasse2026',
                'device_id': 'dev-parent-1',
            },
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertIn('access', login_res.data)

        # Le lien déjà utilisé ne peut pas être réutilisé
        reuse_res = self.client.post(
            '/api/auth/confirm-email/',
            {'token': signed_token, 'device_id': 'dev-parent-1'},
            format='json',
        )
        self.assertEqual(reuse_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(reuse_res.data['code'], 'TOKEN_ALREADY_USED')

    def test_authenticated_parent_can_create_student_and_request_without_passing_parent(self):
        self.client.force_authenticate(user=self.existing_parent)

        stu_res = self.client.post(
            '/api/pedagogy/students/',
            {
                'first_name': 'Karim',
                'last_name': 'Said',
                'school_level': 'COLLEGE',
                'grade': '5ème',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'origin_city': None,
                'parental_consent_granted': True,
            },
            format='json',
        )
        self.assertEqual(stu_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(stu_res.data['parent'], self.existing_parent.id)

        req_res = self.client.post(
            '/api/pedagogy/requests/',
            {
                'student': stu_res.data['id'],
                'subjects_ids': [self.math.id],
                'difficulties_description': 'Besoin de méthodologie et d’exercices guidés en mathématiques.',
                'format_preference': 'EITHER',
                'urgency': 'MEDIUM',
            },
            format='json',
        )
        self.assertEqual(req_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(req_res.data['requested_by'], self.existing_parent.id)
