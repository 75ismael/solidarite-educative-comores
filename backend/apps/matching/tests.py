from django.test import TestCase
from django.contrib.auth import get_user_model
from apps.pedagogy.models import Student, Subject
from apps.matching.models import Pairing, LiaisonNote
from rest_framework.test import APIClient
from rest_framework import status

User = get_user_model()

class MatchingAndLiaisonNoteTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.coordinator = User.objects.create_user(
            username='coord_test',
            email='coord@test.km',
            password='password123',
            role=User.Role.COORDINATOR
        )
        self.volunteer = User.objects.create_user(
            username='vol_test',
            email='vol@test.km',
            password='password123',
            role=User.Role.VOLUNTEER
        )
        self.parent = User.objects.create_user(
            username='parent_test',
            email='parent@test.km',
            password='password123',
            role=User.Role.PARENT
        )
        self.unrelated_user = User.objects.create_user(
            username='other_test',
            email='other@test.km',
            password='password123',
            role=User.Role.PARENT
        )
        self.safeguarding = User.objects.create_user(
            username='safe_test',
            email='safe@test.km',
            password='password123',
            role=User.Role.SAFEGUARDING_OFFICER
        )
        self.subject, _ = Subject.objects.get_or_create(name='Mathématiques')
        self.student = Student.objects.create(
            parent=self.parent,
            first_name='Ali',
            last_name='Mohamed',
            school_level=Student.SchoolLevel.COLLEGE,
            grade='3ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            parental_consent_granted=True
        )
        self.pairing = Pairing.objects.create(
            student=self.student,
            volunteer=self.volunteer,
            coordinator=self.coordinator,
            subject=self.subject,
            weekly_frequency='1x par semaine'
        )

    def test_liaison_note_creation_and_listing(self):
        # Le bénévole poste une note
        self.client.force_authenticate(user=self.volunteer)
        url = f'/api/matching/pairings/{self.pairing.id}/notes/'
        res = self.client.post(url, {'message': 'Bravo pour la séance'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['message'], 'Bravo pour la séance')

        # Le parent consulte la note
        self.client.force_authenticate(user=self.parent)
        res_get = self.client.get(url)
        self.assertEqual(res_get.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_get.data), 1)
        self.assertEqual(res_get.data[0]['message'], 'Bravo pour la séance')

        # Un utilisateur non concerné ne voit aucune note
        self.client.force_authenticate(user=self.unrelated_user)
        res_unrelated = self.client.get(url)
        self.assertEqual(res_unrelated.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_unrelated.data), 0)

    def test_student_full_identity_visibility_by_role(self):
        # 1. Bénévole assigné au binôme -> voit prénom, nom complet, classe, ville, île et ELV-XXXXXX
        self.client.force_authenticate(user=self.volunteer)
        res_vol = self.client.get('/api/matching/pairings/')
        self.assertEqual(res_vol.status_code, status.HTTP_200_OK)
        items = res_vol.data['results'] if isinstance(res_vol.data, dict) else res_vol.data
        student_data = items[0]['student_details']
        self.assertEqual(student_data['first_name'], 'Ali')
        self.assertEqual(student_data['last_name'], 'Mohamed')
        self.assertEqual(student_data['full_name'], 'Ali Mohamed')
        self.assertEqual(student_data['grade'], '3ème')
        self.assertEqual(student_data['city'], 'Moroni')
        self.assertTrue(student_data['anonymous_code'].startswith('ELV-'))

        # 2. Coordinateur, parent et responsable protection -> voient toutes les infos de l'élève
        for authorized_user in [self.coordinator, self.parent, self.safeguarding]:
            self.client.force_authenticate(user=authorized_user)
            res = self.client.get(f'/api/pedagogy/students/{self.student.id}/')
            self.assertEqual(res.status_code, status.HTTP_200_OK)
            self.assertEqual(res.data['first_name'], 'Ali')
            self.assertEqual(res.data['last_name'], 'Mohamed')
            self.assertEqual(res.data['full_name'], 'Ali Mohamed')

        # 3. Utilisateur non autorisé -> accès refusé à la fiche et identité masquée si sérialisée directement
        self.client.force_authenticate(user=self.unrelated_user)
        res_forbidden = self.client.get(f'/api/pedagogy/students/{self.student.id}/')
        self.assertEqual(res_forbidden.status_code, status.HTTP_404_NOT_FOUND)
