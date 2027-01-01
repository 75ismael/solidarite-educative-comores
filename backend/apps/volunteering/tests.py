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


class InstitutionalSharingAndMultiProfileTests(TestCase):
    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone
        from apps.pedagogy.models import Student
        from apps.matching.models import Pairing
        from apps.sessions_track.models import TutoringSession, SessionReport

        self.timezone = timezone
        self.timedelta = timedelta
        self.Student = Student
        self.Pairing = Pairing
        self.TutoringSession = TutoringSession
        self.SessionReport = SessionReport

        self.client = APIClient()
        self.coordinator = User.objects.create_user(
            username='coord_inst',
            email='coord_inst@test.km',
            password='password123',
            role=User.Role.COORDINATOR,
            email_verified=True,
        )
        self.volunteer_user = User.objects.create_user(
            username='mentor_etudiant',
            email='mentor_etudiant@test.km',
            password='password123',
            first_name='Fatima',
            last_name='Hassani',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.subject, _ = Subject.objects.get_or_create(
            name='Mathématiques',
            defaults={'category': 'Sciences'},
        )
        self.profile = VolunteerProfile.objects.create(
            user=self.volunteer_user,
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            mentor_type=VolunteerProfile.MentorType.ETUDIANT,
            institution_name='Université des Comores',
            institution_type=VolunteerProfile.InstitutionType.UNIVERSITE,
        )
        self.profile.subjects.add(self.subject)

        self.other_volunteer = User.objects.create_user(
            username='mentor_pro',
            email='mentor_pro@test.km',
            password='password123',
            first_name='Karim',
            last_name='Madi',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )
        self.other_profile = VolunteerProfile.objects.create(
            user=self.other_volunteer,
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            mentor_type=VolunteerProfile.MentorType.DIPLOME_PRO,
        )

    def test_profile_mentor_type_institution_verification_and_consent_tampering_blocked(self):
        from apps.admin_dashboard.models import AdminAuditLog

        self.client.force_authenticate(user=self.volunteer_user)
        res = self.client.patch(
            '/api/volunteering/profile/me/',
            {
                'mentor_type': 'pair_eleve',
                'institution_name': 'Lycée Saïd Mohamed Cheikh',
                'institution_type': 'LYCEE',
                'institution_verified': True,  # Doit rester ignoré côté bénévole
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.mentor_type, 'pair_eleve')
        self.assertEqual(self.profile.institution_name, 'Lycée Saïd Mohamed Cheikh')
        self.assertFalse(self.profile.institution_verified)

        # Le coordinateur valide l'établissement mais ne peut pas forcer le consentement du mentor
        self.client.force_authenticate(user=self.coordinator)
        coord_res = self.client.patch(
            f'/api/volunteering/profiles/{self.profile.id}/',
            {
                'institution_verified': True,
                'share_hours_with_institution': True,
                'allow_bonus_attestation': True,
            },
            format='json',
        )
        self.assertEqual(coord_res.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertTrue(self.profile.institution_verified)
        self.assertFalse(self.profile.share_hours_with_institution)
        self.assertFalse(self.profile.allow_bonus_attestation)

        # Si le mentor modifie le nom d'établissement, institution_verified est réinitialisé à False
        self.client.force_authenticate(user=self.volunteer_user)
        edit_res = self.client.patch(
            '/api/volunteering/profile/me/',
            {
                'institution_name': 'Université de Ngazidja',
                'share_hours_with_institution': True,
                'allow_bonus_attestation': True,
            },
            format='json',
        )
        self.assertEqual(edit_res.status_code, status.HTTP_200_OK)
        self.profile.refresh_from_db()
        self.assertFalse(self.profile.institution_verified)
        self.assertTrue(self.profile.share_hours_with_institution)
        self.assertTrue(self.profile.allow_bonus_attestation)
        self.assertIsNotNone(self.profile.consent_updated_at)
        self.assertTrue(
            AdminAuditLog.objects.filter(
                action='volunteering.institutional_consent.update',
                actor=self.volunteer_user,
            ).exists()
        )

    def test_institutional_statement_requires_consent_and_respects_immediate_revocation(self):
        from apps.admin_dashboard.models import AdminAuditLog

        # Consentement partiel (manque allow_bonus_attestation) -> refus 403
        self.profile.share_hours_with_institution = True
        self.profile.allow_bonus_attestation = False
        self.profile.save()

        self.client.force_authenticate(user=self.coordinator)
        denied_res = self.client.get(
            f'/api/volunteering/profiles/{self.profile.id}/institutional-statement/'
        )
        self.assertEqual(denied_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(denied_res.data['code'], 'INSTITUTIONAL_CONSENT_REQUIRED')
        self.assertTrue(
            AdminAuditLog.objects.filter(
                action='volunteering.institutional_statement.denied',
                target=f'volunteer_profile:#{self.profile.id}',
            ).exists()
        )

        # Activation des deux consentements par le bénévole
        self.client.force_authenticate(user=self.volunteer_user)
        self.client.patch(
            '/api/volunteering/profile/me/',
            {'share_hours_with_institution': True, 'allow_bonus_attestation': True},
            format='json',
        )

        self.client.force_authenticate(user=self.coordinator)
        ok_res = self.client.get(
            f'/api/volunteering/profiles/{self.profile.id}/institutional-statement/'
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)

        # Révocation immédiate par le bénévole -> blocage immédiat côté coordination
        self.client.force_authenticate(user=self.volunteer_user)
        revoke_res = self.client.patch(
            '/api/volunteering/profile/me/',
            {'share_hours_with_institution': False},
            format='json',
        )
        self.assertEqual(revoke_res.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=self.coordinator)
        after_revoke = self.client.get(
            f'/api/volunteering/profiles/{self.profile.id}/institutional-statement/'
        )
        self.assertEqual(after_revoke.status_code, status.HTTP_403_FORBIDDEN)

    def test_institutional_statement_counts_only_validated_sessions_and_excludes_minor_identity(self):
        from apps.admin_dashboard.models import AdminAuditLog

        self.profile.share_hours_with_institution = True
        self.profile.allow_bonus_attestation = True
        self.profile.institution_verified = True
        self.profile.save()

        parent = User.objects.create_user(
            username='parent_priv',
            email='parent_priv@test.km',
            password='password123',
            role=User.Role.PARENT,
        )
        student = self.Student.objects.create(
            first_name='MinaConfidentielle',
            last_name='AliConfidentiel',
            school_level=self.Student.SchoolLevel.COLLEGE,
            grade='3ème',
            city='Moroni',
            parent=parent,
            parental_consent_granted=True,
        )
        pairing = self.Pairing.objects.create(
            student=student,
            volunteer=self.volunteer_user,
            coordinator=self.coordinator,
            subject=self.subject,
        )
        now = self.timezone.now()

        # 1. Séance réalisée + compte rendu -> comptabilisée (75 min)
        s_valid = self.TutoringSession.objects.create(
            pairing=pairing,
            title='Fractions et proportionnalité',
            scheduled_at=now - self.timedelta(days=2),
            duration_minutes=90,
            status=self.TutoringSession.Status.COMPLETED,
        )
        self.SessionReport.objects.create(
            session=s_valid,
            duration_actual_minutes=75,
            topics_covered='Fractions simples',
        )
        # 2. Séance COMPLETED sans compte rendu -> ignorée
        self.TutoringSession.objects.create(
            pairing=pairing,
            title='Séance sans CR',
            scheduled_at=now - self.timedelta(days=1),
            duration_minutes=120,
            status=self.TutoringSession.Status.COMPLETED,
        )
        # 3. Séance SCHEDULED -> ignorée
        self.TutoringSession.objects.create(
            pairing=pairing,
            title='Séance future',
            scheduled_at=now + self.timedelta(days=2),
            duration_minutes=60,
            status=self.TutoringSession.Status.SCHEDULED,
        )

        # Un utilisateur non-manager (ex. le parent ou un bénévole) ne peut pas appeler l'endpoint coordination
        self.client.force_authenticate(user=parent)
        self.assertEqual(
            self.client.get(f'/api/volunteering/profiles/{self.profile.id}/institutional-statement/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.coordinator)
        # Filtrage vivier par mentor_type
        list_res = self.client.get('/api/volunteering/profiles/?mentor_type=etudiant')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        items = list_res.data.get('results', list_res.data) if isinstance(list_res.data, dict) else list_res.data
        list_ids = [item['id'] for item in items]
        self.assertIn(self.profile.id, list_ids)
        self.assertNotIn(self.other_profile.id, list_ids)

        # Relevé JSON agrégé
        json_res = self.client.get(
            f'/api/volunteering/profiles/{self.profile.id}/institutional-statement/'
        )
        self.assertEqual(json_res.status_code, status.HTTP_200_OK)
        self.assertEqual(json_res.data['engagement']['validated_sessions_count'], 1)
        self.assertEqual(json_res.data['engagement']['total_minutes'], 75)
        self.assertEqual(json_res.data['engagement']['total_hours'], 1.25)
        self.assertEqual(json_res.data['engagement']['subjects'], ['Mathématiques'])
        self.assertEqual(json_res.data['engagement']['levels_covered'], ['Collège'])
        body_text = json_res.content.decode('utf-8')
        self.assertNotIn('MinaConfidentielle', body_text)
        self.assertNotIn('AliConfidentiel', body_text)
        self.assertNotIn(student.anonymous_code, body_text)

        # Relevé PDF + journalisation d'audit
        pdf_res = self.client.get(
            f'/api/volunteering/profiles/{self.profile.id}/institutional-statement/?export=pdf'
        )
        self.assertEqual(pdf_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pdf_res['Content-Type'], 'application/pdf')
        self.assertTrue(pdf_res.content.startswith(b'%PDF'))
        self.assertNotIn(b'MinaConfidentielle', pdf_res.content)
        self.assertNotIn(b'AliConfidentiel', pdf_res.content)
        self.assertNotIn(student.anonymous_code.encode('utf-8'), pdf_res.content)
        self.assertTrue(
            AdminAuditLog.objects.filter(
                action='volunteering.institutional_statement.export',
                target=f'volunteer_profile:#{self.profile.id}',
            ).exists()
        )
