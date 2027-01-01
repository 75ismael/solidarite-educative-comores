from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.admin_dashboard.models import AdminAuditLog
from apps.matching.models import Pairing, PairingHistory
from apps.pedagogy.models import Student, Subject, SupportRequest
from apps.territories.models import City, Island, Office, OfficeUser, TerritorialReport
from apps.volunteering.models import VolunteerProfile

User = get_user_model()


class TerritorialManagementAndSecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Îles et villes seedées par la migration 0002
        self.ngazidja = Island.objects.get(code='NGAZIDJA')
        self.ndzuwani = Island.objects.get(code='NDZUWANI')
        self.mwali = Island.objects.get(code='MWALI')

        self.moroni = City.objects.get(island=self.ngazidja, name='Moroni')
        self.mitsamiouli = City.objects.get(island=self.ngazidja, name='Mitsamiouli')
        self.mutsamudu = City.objects.get(island=self.ndzuwani, name='Mutsamudu')
        self.fomboni = City.objects.get(island=self.mwali, name='Fomboni')

        # Bureaux insulaires existants + bureaux municipaux
        self.office_ngazidja = Office.objects.get(office_type=Office.OfficeType.ISLAND, island=self.ngazidja)
        self.office_ndzuwani = Office.objects.get(office_type=Office.OfficeType.ISLAND, island=self.ndzuwani)

        self.office_moroni = Office.objects.create(
            name='Bureau municipal de Moroni',
            code='BUR-NGAZIDJA-MORONI',
            office_type=Office.OfficeType.MUNICIPAL,
            city=self.moroni,
        )
        self.office_mitsamiouli = Office.objects.create(
            name='Bureau municipal de Mitsamiouli',
            code='BUR-NGAZIDJA-MITSAMIOULI',
            office_type=Office.OfficeType.MUNICIPAL,
            city=self.mitsamiouli,
        )

        # Comptes responsables
        self.nat_admin = User.objects.create_user(
            username='nat_admin',
            email='nat_admin@test.km',
            password='Password123!',
            role=User.Role.ADMIN,
            email_verified=True,
        )
        self.ngazidja_mgr = User.objects.create_user(
            username='ngazidja_mgr',
            email='ngazidja_mgr@test.km',
            password='Password123!',
            role=User.Role.ISLAND_MANAGER,
            email_verified=True,
        )
        self.ngazidja_ou = OfficeUser.objects.create(
            user=self.ngazidja_mgr,
            office=self.office_ngazidja,
            can_validate_registrations=True,
            can_manage_municipal_offices=True,
            can_assign_mentors=True,
            can_authorize_cross_territory=False,
            can_manage_staff=True,
        )

        self.ndzuwani_mgr = User.objects.create_user(
            username='ndzuwani_mgr',
            email='ndzuwani_mgr@test.km',
            password='Password123!',
            role=User.Role.ISLAND_MANAGER,
            email_verified=True,
        )
        OfficeUser.objects.create(
            user=self.ndzuwani_mgr,
            office=self.office_ndzuwani,
            can_validate_registrations=True,
            can_manage_municipal_offices=False,
            can_assign_mentors=True,
        )

        self.moroni_mgr = User.objects.create_user(
            username='moroni_mgr',
            email='moroni_mgr@test.km',
            password='Password123!',
            role=User.Role.CITY_MANAGER,
            email_verified=True,
        )
        self.moroni_ou = OfficeUser.objects.create(
            user=self.moroni_mgr,
            office=self.office_moroni,
            can_validate_registrations=True,
            can_assign_mentors=True,
            can_authorize_cross_territory=False,
        )

        # Matière
        self.maths, _ = Subject.objects.get_or_create(name='Mathématiques')

        # Parents & Élèves (dont un élève originaire de Mutsamudu mais résidant à Moroni!)
        self.parent_moroni = User.objects.create_user(
            username='p_moroni', email='p_moroni@test.km', password='Password123!',
            role=User.Role.PARENT, email_verified=True,
        )
        self.student_user_moroni = User.objects.create_user(
            username='stu_moroni', email='stu_moroni@test.km', password='Password123!',
            first_name='Nassim', last_name='Moroni',
            role=User.Role.STUDENT, email_verified=True,
        )
        self.student_moroni = Student.objects.create(
            parent=self.parent_moroni,
            student_user=self.student_user_moroni,
            first_name='Nassim',
            last_name='Moroni',
            school_level=Student.SchoolLevel.COLLEGE,
            grade='3ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            origin_city=self.moroni,
            origin_verified=True,
            registration_status=Student.RegistrationStatus.VALIDATED,
            parental_consent_granted=True,
        )

        self.student_mitsamiouli = Student.objects.create(
            parent=self.parent_moroni,
            first_name='Salima',
            last_name='Mitsamiouli',
            school_level=Student.SchoolLevel.COLLEGE,
            grade='4ème',
            island=Student.Island.NGAZIDJA,
            city='Mitsamiouli',
            origin_city=self.mitsamiouli,
            origin_verified=True,
            registration_status=Student.RegistrationStatus.VALIDATED,
            parental_consent_granted=True,
        )

        # Élève originaire de Mutsamudu (Ndzuwani) mais résidant actuellement à Moroni (Ngazidja)
        self.student_mutsamudu_residing_moroni = Student.objects.create(
            parent=self.parent_moroni,
            first_name='Farah',
            last_name='Mutsamudu',
            school_level=Student.SchoolLevel.LYCEE,
            grade='1ère',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            origin_city=self.mutsamudu,
            origin_verified=True,
            registration_status=Student.RegistrationStatus.VALIDATED,
            parental_consent_granted=True,
        )

        # Élève historique sans ville d'origine (ne doit pas fuiter aux bureaux locaux)
        self.student_unassigned = Student.objects.create(
            parent=self.parent_moroni,
            first_name='Legacy',
            last_name='SansOrigine',
            school_level=Student.SchoolLevel.COLLEGE,
            grade='5ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            origin_city=None,
            origin_verified=False,
            registration_status=Student.RegistrationStatus.VALIDATED,
            parental_consent_granted=True,
        )

        self.req_moroni = SupportRequest.objects.create(
            student=self.student_moroni,
            requested_by=self.parent_moroni,
            difficulties_description='Soutien algèbre',
        )
        self.req_moroni.subjects.add(self.maths)

        # Mentors
        self.vol_moroni_user = User.objects.create_user(
            username='vol_moroni', email='vol_moroni@test.km', password='Password123!',
            first_name='Aminata', last_name='Moroni',
            role=User.Role.VOLUNTEER, island=User.Island.NGAZIDJA, city='Moroni',
            origin_city=self.moroni, origin_verified=True, is_verified=True, email_verified=True,
        )
        self.vol_moroni = VolunteerProfile.objects.create(
            user=self.vol_moroni_user,
            origin_city=self.moroni,
            origin_verified=True,
            levels_can_teach=VolunteerProfile.LevelChoice.TOUS,
            availabilities='Samedi matin',
            hours_per_week=3,
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            is_available_for_new_student=True,
        )
        self.vol_moroni.subjects.add(self.maths)

        self.vol_mitsamiouli_user = User.objects.create_user(
            username='vol_mits', email='vol_mits@test.km', password='Password123!',
            first_name='Said', last_name='Mitsamiouli',
            role=User.Role.VOLUNTEER, island=User.Island.NGAZIDJA, city='Mitsamiouli',
            origin_city=self.mitsamiouli, origin_verified=True, is_verified=True, email_verified=True,
        )
        self.vol_mitsamiouli = VolunteerProfile.objects.create(
            user=self.vol_mitsamiouli_user,
            origin_city=self.mitsamiouli,
            origin_verified=True,
            levels_can_teach=VolunteerProfile.LevelChoice.TOUS,
            availabilities='Dimanche matin',
            hours_per_week=2,
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            is_available_for_new_student=True,
        )
        self.vol_mitsamiouli.subjects.add(self.maths)

        self.vol_mutsamudu_user = User.objects.create_user(
            username='vol_muts', email='vol_muts@test.km', password='Password123!',
            first_name='Fatima', last_name='Mutsamudu',
            role=User.Role.VOLUNTEER, island=User.Island.FRANCE, city='Paris',
            origin_city=self.mutsamudu, origin_verified=True, is_verified=True, email_verified=True,
        )
        self.vol_mutsamudu = VolunteerProfile.objects.create(
            user=self.vol_mutsamudu_user,
            origin_city=self.mutsamudu,
            origin_verified=True,
            levels_can_teach=VolunteerProfile.LevelChoice.TOUS,
            availabilities='Soirs',
            hours_per_week=2,
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            is_available_for_new_student=True,
        )
        self.vol_mutsamudu.subjects.add(self.maths)

    def test_municipal_manager_isolation_and_origin_over_residence(self):
        self.client.force_authenticate(user=self.moroni_mgr)

        # 1. Ne voit que les élèves originaires de Moroni (et pas Mitsamiouli, Mutsamudu résidant à Moroni, ni sans origine)
        res_stu = self.client.get('/api/pedagogy/students/')
        self.assertEqual(res_stu.status_code, status.HTTP_200_OK)
        items = res_stu.data.get('results', res_stu.data)
        ids = {s['id'] for s in items}
        self.assertEqual(ids, {self.student_moroni.id})

        # 2. Accès direct à un élève d'une autre ville (ou résidant à Moroni mais originaire de Mutsamudu) -> 404
        self.assertEqual(
            self.client.get(f'/api/pedagogy/students/{self.student_mitsamiouli.id}/').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(f'/api/pedagogy/students/{self.student_mutsamudu_residing_moroni.id}/').status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # 3. Filtrage forcé sur une autre ville ou île via query param -> 403
        self.assertEqual(
            self.client.get(f'/api/pedagogy/students/?city_id={self.mitsamiouli.id}').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(f'/api/territories/dashboard/?island_id={self.ngazidja.id}').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 4. Mentors : ne voit que le mentor de Moroni
        res_vol = self.client.get('/api/volunteering/profiles/')
        self.assertEqual(res_vol.status_code, status.HTTP_200_OK)
        vol_items = res_vol.data.get('results', res_vol.data)
        self.assertEqual({v['id'] for v in vol_items}, {self.vol_moroni.id})

        # 5. Stats municipales strictes
        dash = self.client.get('/api/territories/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data['summary']['total_students'], 1)
        self.assertEqual(dash.data['summary']['total_mentors'], 1)

    def test_island_manager_sees_all_island_cities_and_blocked_on_other_islands(self):
        self.client.force_authenticate(user=self.ngazidja_mgr)

        # Voit Moroni + Mitsamiouli, mais JAMAIS Mutsamudu (même résidant à Moroni) ni sans origine
        res_stu = self.client.get('/api/pedagogy/students/')
        self.assertEqual(res_stu.status_code, status.HTTP_200_OK)
        ids = {s['id'] for s in res_stu.data.get('results', res_stu.data)}
        self.assertEqual(ids, {self.student_moroni.id, self.student_mitsamiouli.id})

        # Tentative d'accès direct ou filtre sur Ndzuwani -> bloqué (404 / 403)
        self.assertEqual(
            self.client.get(f'/api/pedagogy/students/{self.student_mutsamudu_residing_moroni.id}/').status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(f'/api/territories/dashboard/?island_id={self.ndzuwani.id}').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Peut créer un bureau municipal sur Ngazidja (autorisé), PAS sur Ndzuwani
        iconi = City.objects.get(island=self.ngazidja, name='Iconi')
        res_ok = self.client.post(
            '/api/territories/offices/',
            {'name': 'Bureau municipal Iconi', 'office_type': 'MUNICIPAL', 'city': iconi.id},
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)

        domoni = City.objects.get(island=self.ndzuwani, name='Domoni')
        res_forbidden = self.client.post(
            '/api/territories/offices/',
            {'name': 'Bureau municipal Domoni', 'office_type': 'MUNICIPAL', 'city': domoni.id},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Un responsable insulaire sans can_manage_municipal_offices est bloqué même sur son île
        self.client.force_authenticate(user=self.ndzuwani_mgr)
        res_no_perm = self.client.post(
            '/api/territories/offices/',
            {'name': 'Bureau Domoni', 'office_type': 'MUNICIPAL', 'city': domoni.id},
            format='json',
        )
        self.assertEqual(res_no_perm.status_code, status.HTTP_403_FORBIDDEN)

    def test_national_admin_supervises_all_islands_and_assigns_unassigned_origins(self):
        self.client.force_authenticate(user=self.nat_admin)

        res_stu = self.client.get('/api/pedagogy/students/')
        self.assertEqual(res_stu.status_code, status.HTTP_200_OK)
        ids = {s['id'] for s in res_stu.data.get('results', res_stu.data)}
        self.assertEqual(
            ids,
            {
                self.student_moroni.id,
                self.student_mitsamiouli.id,
                self.student_mutsamudu_residing_moroni.id,
                self.student_unassigned.id,
            },
        )

        # Tableau de bord national
        dash = self.client.get('/api/territories/dashboard/')
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(dash.data['summary']['total_students'], 4)
        self.assertEqual(dash.data['summary']['unassigned_students_count'], 1)
        self.assertEqual(len(dash.data['students_by_island']), 3)

        # Rattachement progressif de l'élève sans origine à Fomboni (Mwali)
        res_unass = self.client.get('/api/territories/unassigned-origins/')
        self.assertEqual(res_unass.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_unass.data['students']), 1)

        res_assign = self.client.post(
            '/api/territories/unassigned-origins/assign/',
            {'entity_type': 'student', 'entity_id': self.student_unassigned.id, 'origin_city_id': self.fomboni.id},
            format='json',
        )
        self.assertEqual(res_assign.status_code, status.HTTP_200_OK)
        self.student_unassigned.refresh_from_db()
        self.assertEqual(self.student_unassigned.origin_city_id, self.fomboni.id)
        self.assertTrue(self.student_unassigned.origin_verified)

    def test_security_prevents_self_role_office_or_origin_escalation(self):
        # 1. Impossible de modifier son propre rôle via /api/auth/me/
        self.client.force_authenticate(user=self.moroni_mgr)
        self.client.patch(
            '/api/auth/me/',
            {'role': 'ADMIN', 'origin_verified': True},
            format='json',
        )
        self.moroni_mgr.refresh_from_db()
        self.assertEqual(self.moroni_mgr.role, User.Role.CITY_MANAGER)

        # 2. Impossible de modifier ses propres permissions sur son bureau
        res_self_ou = self.client.patch(
            f'/api/territories/office-users/{self.moroni_ou.id}/',
            {'can_authorize_cross_territory': True},
            format='json',
        )
        self.assertEqual(res_self_ou.status_code, status.HTTP_403_FORBIDDEN)
        self.moroni_ou.refresh_from_db()
        self.assertFalse(self.moroni_ou.can_authorize_cross_territory)

        # 3. Un utilisateur avec origine déjà vérifiée ne peut pas changer son origin_city
        self.client.force_authenticate(user=self.vol_moroni_user)
        res_origin = self.client.patch(
            '/api/auth/me/',
            {'origin_city': self.mutsamudu.id},
            format='json',
        )
        self.assertEqual(res_origin.status_code, status.HTTP_400_BAD_REQUEST)
        self.vol_moroni_user.refresh_from_db()
        self.assertEqual(self.vol_moroni_user.origin_city_id, self.moroni.id)

        # 4. Un responsable local ne peut pas accéder à /api/auth/users/manage/ ni /api/territories/unassigned-origins/
        self.client.force_authenticate(user=self.ngazidja_mgr)
        self.assertEqual(self.client.get('/api/auth/users/manage/').status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get('/api/territories/unassigned-origins/').status_code, status.HTTP_403_FORBIDDEN)

    def test_cross_territory_matching_permissions_and_traceability(self):
        # 1. Responsable municipal sans autorisation hors commune -> bloqué pour same_island et affectation intercommunale
        self.client.force_authenticate(user=self.moroni_mgr)
        res_sug_blocked = self.client.get(f'/api/matching/suggestions/{self.req_moroni.id}/?scope=same_island')
        self.assertEqual(res_sug_blocked.status_code, status.HTTP_403_FORBIDDEN)

        res_pair_blocked = self.client.post(
            '/api/matching/pairings/',
            {
                'student': self.student_moroni.id,
                'volunteer': self.vol_mitsamiouli_user.id,
                'subject': self.maths.id,
                'support_request': self.req_moroni.id,
                'cross_territory_reason': 'Tentative non autorisée',
            },
            format='json',
        )
        self.assertEqual(res_pair_blocked.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Responsable insulaire autorise l'affectation intercommunale sur son île (avec motif) -> OK et tracé
        self.client.force_authenticate(user=self.ngazidja_mgr)
        res_sug_island = self.client.get(f'/api/matching/suggestions/{self.req_moroni.id}/?scope=same_island')
        self.assertEqual(res_sug_island.status_code, status.HTTP_200_OK)
        mits_sug = next(s for s in res_sug_island.data['suggestions'] if s['volunteer_id'] == self.vol_mitsamiouli_user.id)
        # PII masquée pour le mentor d'une autre commune
        self.assertIn('*', mits_sug['volunteer_email'])

        res_pair_inter = self.client.post(
            '/api/matching/pairings/',
            {
                'student': self.student_moroni.id,
                'volunteer': self.vol_mitsamiouli_user.id,
                'subject': self.maths.id,
                'support_request': self.req_moroni.id,
                'cross_territory_reason': 'Manque de mentor en maths sur Moroni ce trimestre',
            },
            format='json',
        )
        self.assertEqual(res_pair_inter.status_code, status.HTTP_201_CREATED)
        pairing = Pairing.objects.get(id=res_pair_inter.data['id'])
        self.assertEqual(pairing.assignment_scope, Pairing.AssignmentScope.INTERCOMMUNAL)
        self.assertTrue(pairing.is_cross_territory)
        self.assertEqual(pairing.cross_territory_authorized_by, self.ngazidja_mgr)
        self.assertTrue(PairingHistory.objects.filter(pairing=pairing).exists())
        self.assertTrue(AdminAuditLog.objects.filter(action='matching.pairing.create').exists())

        # 3. Responsable insulaire sans can_authorize_cross_territory ne peut pas affecter sur une autre île
        res_inter_island_blocked = self.client.post(
            '/api/matching/pairings/',
            {
                'student': self.student_moroni.id,
                'volunteer': self.vol_mutsamudu_user.id,
                'subject': self.maths.id,
                'cross_territory_reason': 'Interinsulaire non autorisé',
            },
            format='json',
        )
        self.assertEqual(res_inter_island_blocked.status_code, status.HTTP_403_FORBIDDEN)

    def test_municipal_report_transmission_and_student_mentor_continuity(self):
        # 1. Moroni transmet un rapport -> visible par Moroni et Ngazidja, invisible pour Ndzuwani
        self.client.force_authenticate(user=self.moroni_mgr)
        res_rep = self.client.post(
            '/api/territories/reports/',
            {
                'office': self.office_moroni.id,
                'period_label': 'Décembre 2026',
                'title': 'Bilan mensuel Moroni',
                'summary': '1 élève suivi, 1 mentor actif.',
            },
            format='json',
        )
        self.assertEqual(res_rep.status_code, status.HTTP_201_CREATED)
        report_id = res_rep.data['id']
        self.assertEqual(res_rep.data['recipient_office'], self.office_ngazidja.id)

        self.client.force_authenticate(user=self.ndzuwani_mgr)
        res_ndz_reps = self.client.get('/api/territories/reports/')
        self.assertEqual(len(res_ndz_reps.data), 0)

        self.client.force_authenticate(user=self.ngazidja_mgr)
        res_ack = self.client.patch(
            f'/api/territories/reports/{report_id}/',
            {'status': 'ACKNOWLEDGED', 'review_notes': 'Bien reçu.'},
            format='json',
        )
        self.assertEqual(res_ack.status_code, status.HTTP_200_OK)
        self.assertEqual(res_ack.data['status'], 'ACKNOWLEDGED')

        # 2. Continuité des fonctionnalités Élève (STUDENT) et Mentor (VOLUNTEER)
        pairing = Pairing.objects.create(
            student=self.student_moroni,
            volunteer=self.vol_moroni_user,
            coordinator=self.moroni_mgr,
            subject=self.maths,
        )
        self.client.force_authenticate(user=self.student_user_moroni)
        res_stu_me = self.client.get('/api/pedagogy/students/')
        self.assertEqual(len(res_stu_me.data.get('results', res_stu_me.data)), 1)
        res_stu_pair = self.client.get('/api/matching/pairings/')
        self.assertEqual(len(res_stu_pair.data.get('results', res_stu_pair.data)), 1)

        self.client.force_authenticate(user=self.vol_moroni_user)
        res_vol_pair = self.client.get('/api/matching/pairings/')
        self.assertEqual(len(res_vol_pair.data.get('results', res_vol_pair.data)), 1)
        self.assertEqual(res_vol_pair.data.get('results', res_vol_pair.data)[0]['id'], pairing.id)

    def test_403_on_out_of_scope_filters_across_all_apps_and_malformed_params(self):
        # Responsable municipal de Moroni : toute tentative de filtre sur une autre ville ou île doit renvoyer 403
        self.client.force_authenticate(user=self.moroni_mgr)
        municipal_forbidden_urls = [
            f'/api/pedagogy/students/?city_id={self.mitsamiouli.id}',
            f'/api/pedagogy/students/?island_id={self.ngazidja.id}',
            '/api/pedagogy/students/?unassigned=1',
            f'/api/pedagogy/requests/?city_id={self.mitsamiouli.id}',
            f'/api/pedagogy/requests/?island_id={self.ndzuwani.id}',
            f'/api/pedagogy/objectives/?city_id={self.mitsamiouli.id}',
            f'/api/volunteering/profiles/?city_id={self.mitsamiouli.id}',
            f'/api/volunteering/profiles/?island_id={self.ngazidja.id}',
            f'/api/matching/pairings/?city_id={self.mitsamiouli.id}',
            f'/api/matching/pairings/?island_id={self.ndzuwani.id}',
            f'/api/sessions/?city_id={self.mitsamiouli.id}',
            f'/api/sessions/reports/feedback/?island_id={self.ngazidja.id}',
            f'/api/safeguarding/alerts/?city_id={self.mitsamiouli.id}',
            f'/api/safeguarding/alerts/?island_id={self.ngazidja.id}',
            f'/api/auth/users/?city_id={self.mitsamiouli.id}',
            f'/api/auth/users/?island_id={self.ngazidja.id}',
            f'/api/territories/offices/?island={self.ngazidja.id}',
            f'/api/territories/dashboard/?city_id={self.mitsamiouli.id}',
        ]
        for url in municipal_forbidden_urls:
            res = self.client.get(url)
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, msg=f'Attendu 403 sur {url}, obtenu {res.status_code}')

        # Paramètre malformé -> 400 (jamais 500)
        self.assertEqual(
            self.client.get('/api/pedagogy/students/?island_id=abc').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.get('/api/territories/dashboard/?city_id=-1').status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Responsable insulaire de Ngazidja : 403 sur Ndzuwani / Mutsamudu
        self.client.force_authenticate(user=self.ngazidja_mgr)
        for url in [
            f'/api/pedagogy/students/?island_id={self.ndzuwani.id}',
            f'/api/pedagogy/students/?city_id={self.mutsamudu.id}',
            f'/api/volunteering/profiles/?island_id={self.ndzuwani.id}',
            f'/api/matching/pairings/?city_id={self.mutsamudu.id}',
            f'/api/sessions/?island_id={self.ndzuwani.id}',
            f'/api/safeguarding/alerts/?city_id={self.mutsamudu.id}',
            f'/api/auth/users/?island_id={self.ndzuwani.id}',
            f'/api/territories/offices/?island={self.ndzuwani.id}',
        ]:
            res = self.client.get(url)
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, msg=f'Attendu 403 sur {url}, obtenu {res.status_code}')

        # Création de demande de soutien pour un élève hors ressort -> 403
        self.client.force_authenticate(user=self.moroni_mgr)
        res_req_oob = self.client.post(
            '/api/pedagogy/requests/',
            {
                'student': self.student_mitsamiouli.id,
                'subjects_ids': [self.maths.id],
                'difficulties_description': 'Tentative hors ressort sur élève de Mitsamiouli',
            },
            format='json',
        )
        self.assertEqual(res_req_oob.status_code, status.HTTP_403_FORBIDDEN)

    def test_current_city_change_and_inter_territory_safeguarding_alerts(self):
        from apps.safeguarding.models import Alert

        # 1. Changement de résidence actuelle (current_city) sans altérer origin_city / origin_verified
        self.client.force_authenticate(user=self.vol_moroni_user)
        res_move = self.client.patch(
            '/api/auth/me/',
            {'current_city': self.mutsamudu.id, 'island': 'NDZUWANI', 'city': 'Mutsamudu'},
            format='json',
        )
        self.assertEqual(res_move.status_code, status.HTTP_200_OK)
        self.vol_moroni_user.refresh_from_db()
        self.assertEqual(self.vol_moroni_user.current_city_id, self.mutsamudu.id)
        self.assertEqual(self.vol_moroni_user.origin_city_id, self.moroni.id)
        self.assertTrue(self.vol_moroni_user.origin_verified)

        # 2. Alerte safeguarding sur un binôme interinsulaire (élève Moroni/Ngazidja + mentor Mutsamudu/Ndzuwani)
        inter_pairing = Pairing.objects.create(
            student=self.student_moroni,
            volunteer=self.vol_mutsamudu_user,
            coordinator=self.nat_admin,
            subject=self.maths,
            assignment_scope=Pairing.AssignmentScope.INTERISLAND,
            is_cross_territory=True,
            cross_territory_authorized_by=self.nat_admin,
            cross_territory_reason='Besoin spécifique lycée',
        )

        # Un responsable d'une autre commune (Mitsamiouli) ou d'une autre île (Ndzuwani) ne peut pas créer d'alerte sur cet élève
        self.client.force_authenticate(user=self.ndzuwani_mgr)
        res_alert_oob = self.client.post(
            '/api/safeguarding/alerts/',
            {
                'alert_type': Alert.AlertType.OTHER,
                'severity': Alert.Severity.INFO,
                'pairing': inter_pairing.id,
                'title': 'Tentative hors île',
                'description': 'Doit être rejetée',
            },
            format='json',
        )
        self.assertEqual(res_alert_oob.status_code, status.HTTP_403_FORBIDDEN)

        # Le bureau de Moroni (ville d'origine de l'élève) crée l'alerte -> escalade auto WARNING + tag INTER-TERRITORIAL
        self.client.force_authenticate(user=self.moroni_mgr)
        res_alert_ok = self.client.post(
            '/api/safeguarding/alerts/',
            {
                'alert_type': Alert.AlertType.PEDAGOGICAL_STAGNATION,
                'severity': Alert.Severity.INFO,
                'pairing': inter_pairing.id,
                'title': 'Difficulté suivi à distance',
                'description': 'Couverture réseau faible pendant 2 séances.',
            },
            format='json',
        )
        self.assertEqual(res_alert_ok.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_alert_ok.data['severity'], Alert.Severity.WARNING)
        self.assertIn('[INTER-TERRITORIAL:', res_alert_ok.data['description'])
        alert_id = res_alert_ok.data['id']

        # Visible par le niveau insulaire de l'élève (Ngazidja), National et Protection Mineurs ; invisible pour Ndzuwani
        safeguarding_user = User.objects.create_user(
            username='safe_u', email='safe_u@test.km', password='Password123!',
            role=User.Role.SAFEGUARDING_OFFICER, email_verified=True,
        )
        for authorized in (self.moroni_mgr, self.ngazidja_mgr, self.nat_admin, safeguarding_user):
            self.client.force_authenticate(user=authorized)
            res = self.client.get(f'/api/safeguarding/alerts/{alert_id}/')
            self.assertEqual(res.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=self.ndzuwani_mgr)
        self.assertEqual(
            self.client.get(f'/api/safeguarding/alerts/{alert_id}/').status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_anti_escalation_partial_patch_bulk_intake_and_migration_0008_idempotence(self):
        import importlib
        from django.apps import apps as django_apps

        # 1. Partial PATCH sur Pairing ne peut pas contourner l'autorisation inter-territoriale
        pairing = Pairing.objects.create(
            student=self.student_moroni,
            volunteer=self.vol_moroni_user,
            coordinator=self.moroni_mgr,
            subject=self.maths,
            assignment_scope=Pairing.AssignmentScope.SAME_CITY,
        )
        self.client.force_authenticate(user=self.moroni_mgr)
        res_patch_pair = self.client.patch(
            f'/api/matching/pairings/{pairing.id}/',
            {'volunteer': self.vol_mitsamiouli_user.id},
            format='json',
        )
        self.assertEqual(res_patch_pair.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Partial PATCH sur Student PENDING ne peut pas rattacher l'élève à une autre ville ni modifier origin_verified
        pending_moroni = Student.objects.create(
            parent=self.parent_moroni,
            first_name='Pending',
            last_name='Moroni',
            school_level=Student.SchoolLevel.PRIMAIRE,
            grade='CM2',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            origin_city=self.moroni,
            origin_verified=False,
            registration_status=Student.RegistrationStatus.PENDING,
            parental_consent_granted=True,
        )
        res_stu_patch = self.client.patch(
            f'/api/pedagogy/students/{pending_moroni.id}/',
            {'origin_city': self.mitsamiouli.id, 'origin_verified': True},
            format='json',
        )
        self.assertEqual(res_stu_patch.status_code, status.HTTP_403_FORBIDDEN)
        pending_moroni.refresh_from_db()
        self.assertEqual(pending_moroni.origin_city_id, self.moroni.id)
        self.assertFalse(pending_moroni.origin_verified)

        # 3. Partial PATCH sur OfficeUser ne peut ni changer le bureau, ni escalader can_manage_staff / can_authorize_cross_territory
        mits_mgr = User.objects.create_user(
            username='mits_mgr', email='mits_mgr@test.km', password='Password123!',
            role=User.Role.CITY_MANAGER, email_verified=True,
        )
        mits_ou = OfficeUser.objects.create(
            user=mits_mgr,
            office=self.office_mitsamiouli,
            can_validate_registrations=True,
        )
        self.client.force_authenticate(user=self.ngazidja_mgr)
        self.assertEqual(
            self.client.patch(
                f'/api/territories/office-users/{mits_ou.id}/',
                {'can_authorize_cross_territory': True},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(
                f'/api/territories/office-users/{mits_ou.id}/',
                {'can_manage_staff': True},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(
                f'/api/territories/office-users/{mits_ou.id}/',
                {'office': self.office_ngazidja.id},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 4. Bulk intake & guichet : un bénévole habilité ne peut pas auto-vérifier l'origine ; un doublon hors ressort ne fuite pas
        guichet_vol = User.objects.create_user(
            username='guichet_vol', email='guichet_vol@test.km', password='Password123!',
            role=User.Role.VOLUNTEER, can_register_families=True, email_verified=True,
        )
        self.client.force_authenticate(user=guichet_vol)
        res_guichet = self.client.post(
            '/api/pedagogy/intake/',
            {
                'parent_full_name': 'Amina Test',
                'parent_phone': '331 55 66',
                'student_first_name': 'Youssouf',
                'student_last_name': 'Test',
                'school_level': 'COLLEGE',
                'grade': '4ème',
                'island': 'NDZUWANI',
                'city': 'Mutsamudu',
                'origin_city_id': self.mutsamudu.id,
                'verify_origin': True,
                'subjects_ids': [self.maths.id],
            },
            format='json',
        )
        self.assertEqual(res_guichet.status_code, status.HTTP_201_CREATED)
        created_stu = Student.objects.get(id=res_guichet.data['student']['id'])
        self.assertFalse(created_stu.origin_verified)
        self.assertEqual(created_stu.registration_status, Student.RegistrationStatus.PENDING)

        # Moroni essaie d'inscrire le même élève (doublon situé à Mutsamudu) -> 409 sans nom ni existing_student
        self.client.force_authenticate(user=self.moroni_mgr)
        res_dup_leak = self.client.post(
            '/api/pedagogy/intake/',
            {
                'parent_full_name': 'Amina Test',
                'parent_phone': '331 55 66',
                'student_first_name': 'Youssouf',
                'student_last_name': 'Test',
                'school_level': 'COLLEGE',
                'grade': '4ème',
                'island': 'NGAZIDJA',
                'city': 'Moroni',
                'origin_city_id': self.moroni.id,
                'subjects_ids': [self.maths.id],
            },
            format='json',
        )
        self.assertEqual(res_dup_leak.status_code, status.HTTP_409_CONFLICT)
        self.assertNotIn('existing_student', res_dup_leak.data)
        self.assertNotIn('Youssouf', res_dup_leak.data['detail'])

        # 5. Idempotence & réversibilité de pedagogy.0008_sync_legacy_registration_status
        mig_0008 = importlib.import_module('apps.pedagogy.migrations.0008_sync_legacy_registration_status')
        legacy_stu = Student.objects.create(
            parent=self.parent_moroni,
            first_name='Legacy2',
            last_name='Test',
            school_level=Student.SchoolLevel.COLLEGE,
            grade='6ème',
            island=Student.Island.NGAZIDJA,
            city='Moroni',
            origin_city=None,
            origin_verified=False,
            registration_status=Student.RegistrationStatus.PENDING,
            parental_consent_granted=True,
        )
        SupportRequest.objects.create(
            student=legacy_stu,
            requested_by=self.parent_moroni,
            difficulties_description='Test migration 0008',
            status=SupportRequest.Status.MATCHED,
        )
        mig_0008.sync_legacy_registration_status(django_apps, None)
        mig_0008.sync_legacy_registration_status(django_apps, None)
        legacy_stu.refresh_from_db()
        self.assertEqual(legacy_stu.registration_status, Student.RegistrationStatus.VALIDATED)
        self.assertIsNone(legacy_stu.origin_city)
        self.assertFalse(legacy_stu.origin_verified)

        # Un élève PENDING sans demande validée reste PENDING
        pending_moroni.refresh_from_db()
        self.assertEqual(pending_moroni.registration_status, Student.RegistrationStatus.PENDING)

        # Reverse remet uniquement les dossiers legacy non vérifiés à PENDING
        mig_0008.reverse_legacy_registration_status(django_apps, None)
        legacy_stu.refresh_from_db()
        self.assertEqual(legacy_stu.registration_status, Student.RegistrationStatus.PENDING)
        # L'élève déjà validé avec origin_verified=True reste VALIDATED
        self.student_moroni.refresh_from_db()
        self.assertEqual(self.student_moroni.registration_status, Student.RegistrationStatus.VALIDATED)

    def test_mentor_origin_lock_pending_reset_and_active_pairing_residence_alert(self):
        from apps.safeguarding.models import Alert

        # 1. Mentor déjà validé (origin_verified=True) : modification directe de origin_city refusée (400) sur /auth/me/ et /volunteering/profile/me/
        self.client.force_authenticate(user=self.vol_moroni_user)
        res_auth_blocked = self.client.patch(
            '/api/auth/me/',
            {'origin_city': self.mutsamudu.id},
            format='json',
        )
        self.assertEqual(res_auth_blocked.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('origin_city', res_auth_blocked.data)

        res_vol_blocked = self.client.patch(
            '/api/volunteering/profile/me/',
            {'origin_city': self.mutsamudu.id},
            format='json',
        )
        self.assertEqual(res_vol_blocked.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('origin_city', res_vol_blocked.data)

        self.vol_moroni_user.refresh_from_db()
        self.assertEqual(self.vol_moroni_user.origin_city_id, self.moroni.id)

        # 2. Mentor avec un binôme actif change sa résidence actuelle -> autorisé + alerte coordination + trace audit
        Pairing.objects.create(
            student=self.student_moroni,
            volunteer=self.vol_moroni_user,
            coordinator=self.moroni_mgr,
            subject=self.maths,
            status=Pairing.Status.ACTIVE,
            assignment_scope=Pairing.AssignmentScope.SAME_CITY,
        )
        res_res_move = self.client.patch(
            '/api/auth/me/',
            {'island': User.Island.FRANCE, 'city': 'Marseille', 'current_city': None},
            format='json',
        )
        self.assertEqual(res_res_move.status_code, status.HTTP_200_OK)
        self.assertTrue(res_res_move.data['has_active_pairing'])
        self.vol_moroni_user.refresh_from_db()
        self.assertEqual(self.vol_moroni_user.island, User.Island.FRANCE)
        self.assertEqual(self.vol_moroni_user.city, 'Marseille')
        self.assertEqual(self.vol_moroni_user.origin_city_id, self.moroni.id)

        self.assertTrue(
            Alert.objects.filter(
                student=self.student_moroni,
                title__icontains='Changement de résidence du mentor',
            ).exists()
        )
        self.assertTrue(
            AdminAuditLog.objects.filter(
                action='territory.mentor_residence_changed',
                target=f'user:#{self.vol_moroni_user.id}',
            ).exists()
        )

        # 3. Mentor non encore validé (origin_verified=False) : modification de origin_city autorisée et statut forcé à PENDING
        pending_vol_user = User.objects.create_user(
            username='vol_pending_orig',
            email='vol_pending_orig@test.km',
            password='Password123!',
            first_name='Halima',
            last_name='Origin',
            role=User.Role.VOLUNTEER,
            island=User.Island.NGAZIDJA,
            city='Moroni',
            origin_city=self.moroni,
            origin_verified=False,
            email_verified=True,
        )
        pending_vol_profile = VolunteerProfile.objects.create(
            user=pending_vol_user,
            origin_city=self.moroni,
            origin_verified=False,
            verification_status=VolunteerProfile.VerificationStatus.REJECTED,
            availabilities='Dimanche',
        )
        self.client.force_authenticate(user=pending_vol_user)
        res_pending_update = self.client.patch(
            '/api/auth/me/',
            {'origin_city': self.mitsamiouli.id, 'origin_verified': True},
            format='json',
        )
        self.assertEqual(res_pending_update.status_code, status.HTTP_200_OK)
        pending_vol_user.refresh_from_db()
        pending_vol_profile.refresh_from_db()
        self.assertEqual(pending_vol_user.origin_city_id, self.mitsamiouli.id)
        self.assertFalse(pending_vol_user.origin_verified)
        self.assertEqual(pending_vol_profile.origin_city_id, self.mitsamiouli.id)
        self.assertFalse(pending_vol_profile.origin_verified)
        self.assertEqual(pending_vol_profile.verification_status, VolunteerProfile.VerificationStatus.PENDING)

