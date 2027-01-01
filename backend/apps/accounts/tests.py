from io import BytesIO
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APIClient
from rest_framework import status
from django.contrib.auth import get_user_model
from apps.accounts.models import TrustedDevice
from apps.matching.services import calculate_match_suggestions
from apps.pedagogy.models import Subject, Student, SupportRequest
from apps.volunteering.models import VolunteerProfile

User = get_user_model()

class EducationalPlatformTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Utilisateurs
        self.admin = User.objects.create_superuser(
            email='admin@test.km', username='admin_test', password='password123',
            role=User.Role.ADMIN
        )
        self.coordinator = User.objects.create_user(
            email='coord@test.km', username='coord_test', password='password123',
            role=User.Role.COORDINATOR, email_verified=True
        )
        TrustedDevice.objects.create(user=self.coordinator, device_id='coord-dev-1')
        self.volunteer = User.objects.create_user(
            email='vol@test.km', username='vol_test', password='password123',
            role=User.Role.VOLUNTEER, island=User.Island.NGAZIDJA
        )
        self.parent = User.objects.create_user(
            email='parent@test.km', username='parent_test', password='password123',
            role=User.Role.PARENT, island=User.Island.NGAZIDJA
        )

        # Matière
        self.maths, _ = Subject.objects.get_or_create(name='Mathématiques')

        # Profil bénévole vérifié
        self.vol_profile = VolunteerProfile.objects.create(
            user=self.volunteer,
            levels_can_teach=VolunteerProfile.LevelChoice.TOUS,
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            is_available_for_new_student=True,
            hours_per_week=3
        )
        self.vol_profile.subjects.add(self.maths)

        # Élève et demande
        self.student = Student.objects.create(
            first_name='Ali',
            last_name='Mohamed',
            parent=self.parent,
            school_level=Student.SchoolLevel.COLLEGE,
            grade='3ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            parental_consent_granted=True
        )
        self.support_req = SupportRequest.objects.create(
            student=self.student,
            requested_by=self.parent,
            difficulties_description='Difficultés en algèbre',
            pedagogical_goals='Obtenir la moyenne au brevet',
            availabilities='Samedi matin'
        )
        self.support_req.subjects.add(self.maths)

    def test_jwt_login(self):
        response = self.client.post('/api/auth/login/', {
            'email': 'coord@test.km',
            'password': 'password123',
            'device_id': 'coord-dev-1',
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertEqual(response.data['user']['role'], 'COORDINATOR')

    def test_anonymous_code_generated_for_student(self):
        self.assertTrue(self.student.anonymous_code.startswith('ELV-'))
        self.assertEqual(self.student.full_name, 'Ali Mohamed')

    def test_matching_suggestion_engine(self):
        suggestions = calculate_match_suggestions(self.support_req.id)
        self.assertTrue(len(suggestions) > 0)
        top = suggestions[0]
        self.assertEqual(top['volunteer_id'], self.volunteer.id)
        self.assertGreaterEqual(top['score'], 60)

    def test_donations_receive_and_manage_flow(self):
        # La page publique de transparence budgétaire n'est plus exposée
        transp_res = self.client.get('/api/finance/transparency/')
        self.assertEqual(transp_res.status_code, status.HTTP_404_NOT_FOUND)

        # Un visiteur peut soumettre une promesse de don (toujours forcée à PLEDGED)
        pledge_res = self.client.post(
            '/api/finance/donations/',
            {
                'donor_name': 'Amina Solidaire',
                'donor_email': 'amina.don@test.km',
                'amount': '50.00',
                'currency': 'EUR',
                'allocation': 'Kits scolaires',
                'status': 'RECEIVED',
                'received_at': '2026-12-25',
            },
            format='json',
        )
        self.assertEqual(pledge_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pledge_res.data['status'], 'PLEDGED')
        donation_id = pledge_res.data['id']

        # Un utilisateur non finance/admin ne peut pas lister les dons
        self.client.force_authenticate(user=self.parent)
        self.assertEqual(self.client.get('/api/finance/donations/').status_code, status.HTTP_403_FORBIDDEN)

        # Un admin ou responsable financier peut consulter et encaisser le don
        self.client.force_authenticate(user=self.admin)
        list_res = self.client.get('/api/finance/donations/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertTrue(any(d['id'] == donation_id and d['donor_email'] == 'amina.don@test.km' for d in list_res.data))

        patch_res = self.client.patch(
            f'/api/finance/donations/{donation_id}/',
            {'status': 'RECEIVED', 'notes': 'Virement vérifié'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data['status'], 'RECEIVED')
        self.assertEqual(patch_res.data['notes'], 'Virement vérifié')

    def test_cms_articles_public_access(self):
        response = self.client.get('/api/cms/articles/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_volunteer_registration_and_profile_flow(self):
        # 1. Inscription bénévole
        reg_res = self.client.post('/api/auth/register/', {
            'email': 'nouveau_benevole@test.km',
            'password': 'password123',
            'first_name': 'Fatima',
            'last_name': 'Said',
            'role': 'VOLUNTEER',
            'phone': '+269 333 44 55',
            'island': 'NDZUWANI',
            'city': 'Mutsamudu'
        })
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg_res.data['user']['role'], 'VOLUNTEER')
        self.assertTrue(reg_res.data['requires_email_confirmation'])

        # 2. Authentification avec le jeton délivré à l'inscription
        token = reg_res.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        # 3. Signature Charte
        sign_res = self.client.post('/api/auth/sign-safeguarding/')
        self.assertEqual(sign_res.status_code, status.HTTP_200_OK)
        self.assertTrue(sign_res.data['user']['safeguarding_signed'])

        # 4. Mise à jour profil bénévole
        prof_res = self.client.put('/api/volunteering/profile/me/', {
            'subjects_ids': [self.maths.id],
            'levels_can_teach': 'LYCEE',
            'languages': 'Français, Shicomori, Arabe',
            'profession_or_studies': 'Professeur de Mathématiques',
            'experience': '10 ans d\'enseignement en lycée',
            'availabilities': 'Samedi matin et Mercredi après-midi',
            'hours_per_week': 3
        })
        self.assertEqual(prof_res.status_code, status.HTTP_200_OK)
        self.assertIn(self.maths.id, prof_res.data['subjects'])
        self.assertEqual(prof_res.data['profession_or_studies'], 'Professeur de Mathématiques')

    def test_duplicate_email_registration_error(self):
        # Tentative d'inscription avec l'email déjà existant du parent
        res = self.client.post('/api/auth/register/', {
            'email': 'parent@test.km',
            'password': 'password123',
            'first_name': 'Autre',
            'last_name': 'Personne',
            'role': 'VOLUNTEER'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', res.data)

    def test_user_can_edit_profile_and_photo(self):
        self.client.force_authenticate(user=self.parent)

        import tempfile
        from django.test import override_settings

        buf = BytesIO()
        Image.new('RGB', (20, 20), color='teal').save(buf, format='PNG')
        buf.seek(0)
        avatar_file = SimpleUploadedFile('avatar.png', buf.read(), content_type='image/png')

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                patch_res = self.client.patch(
                    '/api/auth/me/',
                    {
                        'first_name': 'Nadia',
                        'last_name': 'Hachim',
                        'phone': '+269 331 00 11',
                        'island': 'MWALI',
                        'city': 'Fomboni',
                        'bio': 'Parent engagée à Mohéli.',
                        'avatar': avatar_file,
                    },
                    format='multipart',
                )
                self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
                self.assertEqual(patch_res.data['first_name'], 'Nadia')
                self.assertEqual(patch_res.data['city'], 'Fomboni')
                self.assertTrue(patch_res.data['avatar_display'].startswith('/media/avatars/'))

                remove_res = self.client.patch(
                    '/api/auth/me/',
                    {'remove_avatar': True},
                    format='json',
                )
                self.assertEqual(remove_res.status_code, status.HTTP_200_OK)
                # Détection automatique du prénom 'Nadia' sans genre explicite -> avatar femme
                self.assertEqual(remove_res.data['avatar_display'], '/images/avatar-female.svg')

                auto_male_res = self.client.patch(
                    '/api/auth/me/',
                    {'first_name': 'Mohamed', 'gender': 'UNSPECIFIED'},
                    format='json',
                )
                self.assertEqual(auto_male_res.status_code, status.HTTP_200_OK)
                self.assertEqual(auto_male_res.data['avatar_display'], '/images/avatar-male.svg')

                auto_neutral_res = self.client.patch(
                    '/api/auth/me/',
                    {'first_name': 'Alex', 'gender': 'UNSPECIFIED'},
                    format='json',
                )
                self.assertEqual(auto_neutral_res.status_code, status.HTTP_200_OK)
                self.assertEqual(auto_neutral_res.data['avatar_display'], '/images/avatar-neutral.svg')

                female_res = self.client.patch(
                    '/api/auth/me/',
                    {'gender': 'FEMALE'},
                    format='json',
                )
                self.assertEqual(female_res.status_code, status.HTTP_200_OK)
                self.assertEqual(female_res.data['avatar_display'], '/images/avatar-female.svg')

                male_res = self.client.patch(
                    '/api/auth/me/',
                    {'gender': 'MALE'},
                    format='json',
                )
                self.assertEqual(male_res.status_code, status.HTTP_200_OK)
                self.assertEqual(male_res.data['avatar_display'], '/images/avatar-male.svg')

    def test_email_and_phone_changes_require_verification_before_applying(self):
        from django.core import mail
        from apps.accounts.models import ContactChangeRequest

        user = User.objects.create_user(
            username='aminata',
            email='aminata@old.km',
            password='password123',
            first_name='Aminata',
            last_name='Said',
            role=User.Role.VOLUNTEER,
            phone='+269 331 00 11',
            email_verified=True,
        )
        self.client.force_authenticate(user=user)

        # 1. La modification directe via PATCH /api/auth/me/ doit être refusée
        direct_email_res = self.client.patch(
            '/api/auth/me/',
            {'email': 'aminata@new.km'},
            format='json',
        )
        self.assertEqual(direct_email_res.status_code, status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        self.assertEqual(user.email, 'aminata@old.km')

        direct_phone_res = self.client.patch(
            '/api/auth/me/',
            {'phone': '+269 339 99 88'},
            format='json',
        )
        self.assertEqual(direct_phone_res.status_code, status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        self.assertEqual(user.phone, '+269 331 00 11')

        # 2. Demande de changement d'e-mail -> code envoyé à la NOUVELLE adresse, ancienne conservée
        mail.outbox.clear()
        req_email_res = self.client.post(
            '/api/auth/contact-change/request/',
            {'field': 'EMAIL', 'new_value': 'Aminata@New.km'},
            format='json',
        )
        self.assertEqual(req_email_res.status_code, status.HTTP_201_CREATED)
        token_email = req_email_res.data['request']['challenge_token']
        user.refresh_from_db()
        self.assertEqual(user.email, 'aminata@old.km')
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ['aminata@new.km'])

        # Mauvais code -> refusé
        bad_confirm = self.client.post(
            '/api/auth/contact-change/confirm/',
            {'challenge_token': token_email, 'code': '000000'},
            format='json',
        )
        self.assertEqual(bad_confirm.status_code, status.HTTP_400_BAD_REQUEST)
        user.refresh_from_db()
        self.assertEqual(user.email, 'aminata@old.km')

        # Bon code -> e-mail mis à jour + notification envoyée à l'ancien e-mail
        req_obj = ContactChangeRequest.objects.get(challenge_token=token_email)
        mail.outbox.clear()
        ok_confirm = self.client.post(
            '/api/auth/contact-change/confirm/',
            {'challenge_token': token_email, 'code': req_obj.code},
            format='json',
        )
        self.assertEqual(ok_confirm.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.email, 'aminata@new.km')
        self.assertTrue(user.email_verified)
        self.assertEqual(mail.outbox[0].to, ['aminata@old.km'])

        # 3. Demande de changement de téléphone -> code envoyé à l'e-mail vérifié, ancien numéro conservé jusqu'à validation
        mail.outbox.clear()
        req_phone_res = self.client.post(
            '/api/auth/contact-change/request/',
            {'field': 'PHONE', 'new_value': '+269 339 99 88'},
            format='json',
        )
        self.assertEqual(req_phone_res.status_code, status.HTTP_201_CREATED)
        token_phone = req_phone_res.data['request']['challenge_token']
        user.refresh_from_db()
        self.assertEqual(user.phone, '+269 331 00 11')
        self.assertEqual(mail.outbox[0].to, ['aminata@new.km'])

        phone_req_obj = ContactChangeRequest.objects.get(challenge_token=token_phone)
        ok_phone = self.client.post(
            '/api/auth/contact-change/confirm/',
            {'challenge_token': token_phone, 'code': phone_req_obj.code},
            format='json',
        )
        self.assertEqual(ok_phone.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.phone, '+269 339 99 88')

    def test_verified_user_identity_locked_while_admin_and_coordinator_can_update_with_audit(self):
        from datetime import date
        from apps.admin_dashboard.models import AdminAuditLog
        from apps.matching.models import Pairing

        # 1. Compte non validé sans binôme actif : identité modifiable
        draft_vol = User.objects.create_user(
            username='draft_vol_id',
            email='draft_vol_id@test.km',
            password='password123',
            first_name='Amina',
            last_name='Avant',
            gender=User.Gender.FEMALE,
            role=User.Role.VOLUNTEER,
            is_verified=False,
            email_verified=True,
        )
        self.client.force_authenticate(user=draft_vol)
        res_draft = self.client.patch(
            '/api/auth/me/',
            {
                'first_name': 'Aminata',
                'last_name': 'Apres',
                'gender': User.Gender.FEMALE,
                'birth_date': '1998-04-12',
            },
            format='json',
        )
        self.assertEqual(res_draft.status_code, status.HTTP_200_OK)
        self.assertFalse(res_draft.data['identity_locked'])

        # 2. Une fois le compte validé (ou en binôme actif) : blocage des champs d'identité, mais bio & résidence restent libres
        draft_vol.is_verified = True
        draft_vol.save(update_fields=['is_verified'])
        Pairing.objects.create(
            student=self.student,
            volunteer=draft_vol,
            coordinator=self.coordinator,
            subject=self.maths,
            status=Pairing.Status.ACTIVE,
        )

        for payload in (
            {'first_name': 'Autre'},
            {'last_name': 'Nom'},
            {'gender': User.Gender.MALE},
            {'birth_date': '2000-01-01'},
        ):
            res_blocked = self.client.patch('/api/auth/me/', payload, format='json')
            self.assertEqual(res_blocked.status_code, status.HTTP_400_BAD_REQUEST)

        draft_vol.refresh_from_db()
        self.assertEqual(draft_vol.first_name, 'Aminata')
        self.assertEqual(draft_vol.last_name, 'Apres')
        self.assertEqual(draft_vol.gender, User.Gender.FEMALE)
        self.assertEqual(draft_vol.birth_date, date(1998, 4, 12))

        # Les champs de confort (bio, résidence) restent modifiables
        res_comfort = self.client.patch(
            '/api/auth/me/',
            {'bio': 'Bio mise à jour', 'island': User.Island.NDZUWANI, 'city': 'Mutsamudu'},
            format='json',
        )
        self.assertEqual(res_comfort.status_code, status.HTTP_200_OK)
        draft_vol.refresh_from_db()
        self.assertEqual(draft_vol.bio, 'Bio mise à jour')
        self.assertEqual(draft_vol.city, 'Mutsamudu')

        # 3. Un administrateur peut modifier l'identité via /api/auth/users/manage/<id>/ avec trace d'audit
        self.client.force_authenticate(user=self.admin)
        res_admin_edit = self.client.patch(
            f'/api/auth/users/manage/{draft_vol.id}/',
            {'first_name': 'Salma', 'last_name': 'Rectifiee', 'gender': User.Gender.FEMALE, 'birth_date': '1997-05-20'},
            format='json',
        )
        self.assertEqual(res_admin_edit.status_code, status.HTTP_200_OK)
        draft_vol.refresh_from_db()
        self.assertEqual(draft_vol.first_name, 'Salma')
        self.assertEqual(draft_vol.last_name, 'Rectifiee')
        self.assertEqual(draft_vol.birth_date, date(1997, 5, 20))
        self.assertTrue(
            AdminAuditLog.objects.filter(
                action='user.identity_update',
                target=draft_vol.email,
            ).exists()
        )

        # 4. Un coordinateur peut modifier son propre profil identitaire même si is_verified=True
        self.coordinator.is_verified = True
        self.coordinator.save(update_fields=['is_verified'])
        self.client.force_authenticate(user=self.coordinator)
        res_coord = self.client.patch(
            '/api/auth/me/',
            {'first_name': 'Coord', 'last_name': 'Valide'},
            format='json',
        )
        self.assertEqual(res_coord.status_code, status.HTTP_200_OK)
        self.assertFalse(res_coord.data['identity_locked'])


