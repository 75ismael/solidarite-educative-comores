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
