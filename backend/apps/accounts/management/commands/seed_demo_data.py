from datetime import date, timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from django.contrib.auth import get_user_model
from apps.cms.models import PageContent, Article, KeyMetric, Testimonial, FAQItem, Partner, SiteSettings, BoardMember, HeroSlide
from apps.pedagogy.models import Subject, Student, SupportRequest, LearningObjective
from apps.volunteering.models import VolunteerProfile, PublicMission, MissionApplication
from apps.matching.models import Pairing, PairingHistory, LiaisonNote
from apps.sessions_track.models import TutoringSession, SessionReport
from apps.safeguarding.models import Alert, ConfidentialReport
from apps.finance.models import Donation, Expense, FinancialCampaign

User = get_user_model()

class Command(BaseCommand):
    help = 'Seed initial demonstration data for the Comoros Educational Solidarity Platform'

    def handle(self, *args, **options):
        self.stdout.write("Initialisation des données de démonstration...")

        # 1. Utilisateurs
        admin, _ = User.objects.get_or_create(
            email='admin@benevolat.km',
            defaults={
                'username': 'admin',
                'first_name': 'Admin',
                'last_name': 'Système',
                'role': User.Role.ADMIN,
                'island': User.Island.FRANCE,
                'city': 'Paris',
                'is_staff': True,
                'is_superuser': True,
                'is_verified': True,
                'is_association_member': True,
                'safeguarding_signed': True
            }
        )
        admin.set_password('admin1234')
        admin.save()

        coordinator, _ = User.objects.get_or_create(
            email='coordinateur@benevolat.km',
            defaults={
                'username': 'coordinateur',
                'first_name': 'Nassur',
                'last_name': 'Ali',
                'role': User.Role.COORDINATOR,
                'island': User.Island.NGAZIDJA,
                'city': 'Moroni',
                'is_staff': True,
                'is_verified': True,
                'is_association_member': True,
                'safeguarding_signed': True,
                'bio': 'Coordinateur pédagogique du programme pilote à Moroni.'
            }
        )
        coordinator.set_password('pass1234')
        coordinator.save()

        safeguarding_officer, _ = User.objects.get_or_create(
            email='protection@benevolat.km',
            defaults={
                'username': 'protection',
                'first_name': 'Dr. Mariama',
                'last_name': 'Mbae',
                'role': User.Role.SAFEGUARDING_OFFICER,
                'island': User.Island.NGAZIDJA,
                'city': 'Moroni',
                'is_staff': True,
                'is_verified': True,
                'is_association_member': True,
                'safeguarding_signed': True,
                'bio': 'Référente protection de l\'enfance et éthique des accompagnements.'
            }
        )
        safeguarding_officer.set_password('pass1234')
        safeguarding_officer.save()

        financial_officer, _ = User.objects.get_or_create(
            email='finances@benevolat.km',
            defaults={
                'username': 'finances',
                'first_name': 'Karim',
                'last_name': 'Soilihi',
                'role': User.Role.FINANCIAL_OFFICER,
                'island': User.Island.FRANCE,
                'city': 'Marseille',
                'is_staff': True,
                'is_association_member': True,
                'is_verified': True,
                'safeguarding_signed': True
            }
        )
        financial_officer.set_password('pass1234')
        financial_officer.save()

        # Bénévoles
        vol1, _ = User.objects.get_or_create(
            email='aminata.benevole@benevolat.km',
            defaults={
                'username': 'aminata_b',
                'first_name': 'Aminata',
                'last_name': 'Mohamed',
                'role': User.Role.VOLUNTEER,
                'island': User.Island.NGAZIDJA,
                'city': 'Moroni',
                'is_verified': True,
                'safeguarding_signed': True,
                'bio': 'Étudiante en Master de Sciences Physiques et Mathématiques, passionnée par la transmission du savoir.'
            }
        )
        vol1.set_password('pass1234')
        vol1.save()

        vol2, _ = User.objects.get_or_create(
            email='said.benevole@benevolat.km',
            defaults={
                'username': 'said_b',
                'first_name': 'Saïd',
                'last_name': 'Ahmed',
                'role': User.Role.VOLUNTEER,
                'island': User.Island.NDZUWANI,
                'city': 'Mutsamudu',
                'is_verified': True,
                'safeguarding_signed': True,
                'bio': 'Enseignant retraité de Lettres modernes et Français.'
            }
        )
        vol2.set_password('pass1234')
        vol2.save()

        # Parents
        parent1, _ = User.objects.get_or_create(
            email='fatima.parent@benevolat.km',
            defaults={
                'username': 'fatima_p',
                'first_name': 'Fatima',
                'last_name': 'Ibrahim',
                'role': User.Role.PARENT,
                'island': User.Island.NGAZIDJA,
                'city': 'Moroni - Coulée',
                'phone': '+269 332 11 22',
                'is_verified': True,
                'safeguarding_signed': True
            }
        )
        parent1.set_password('pass1234')
        parent1.save()

        # 2. Matières
        matieres = [
            'Mathématiques', 'Français', 'Sciences & SVT',
            'Physique-Chimie', 'Histoire-Géographie', 'Anglais', 'Arabe'
        ]
        subject_objs = {}
        for m_name in matieres:
            s_obj, _ = Subject.objects.get_or_create(name=m_name)
            subject_objs[m_name] = s_obj

        # 3. Profils Bénévoles
        prof1, _ = VolunteerProfile.objects.get_or_create(
            user=vol1,
            defaults={
                'levels_can_teach': VolunteerProfile.LevelChoice.TOUS,
                'languages': 'Français, Shicomori',
                'profession_or_studies': 'Master Sciences Physiques',
                'experience': '2 ans de cours de soutien bénévole pour les élèves de 3ème.',
                'availabilities': 'Mercredi après-midi et Samedi matin',
                'hours_per_week': 3,
                'verification_status': VolunteerProfile.VerificationStatus.VERIFIED,
                'is_available_for_new_student': True
            }
        )
        prof1.subjects.set([subject_objs['Mathématiques'], subject_objs['Physique-Chimie']])

        prof2, _ = VolunteerProfile.objects.get_or_create(
            user=vol2,
            defaults={
                'levels_can_teach': VolunteerProfile.LevelChoice.COLLEGE,
                'languages': 'Français, Shicomori, Arabe',
                'profession_or_studies': 'Professeur de Français',
                'experience': 'Plus de 20 ans d\'enseignement en collège et lycée à Anjouan.',
                'availabilities': 'Mardi et Jeudi soir',
                'hours_per_week': 2,
                'verification_status': VolunteerProfile.VerificationStatus.VERIFIED,
                'is_available_for_new_student': True
            }
        )
        prof2.subjects.set([subject_objs['Français'], subject_objs['Histoire-Géographie']])

        # 4. Élèves
        student1, _ = Student.objects.get_or_create(
            first_name='Salim',
            last_name='Ibrahim',
            parent=parent1,
            defaults={
                'school_level': Student.SchoolLevel.COLLEGE,
                'grade': 'Classe de 3ème',
                'island': Student.Island.NGAZIDJA,
                'city': 'Moroni',
                'school_name': 'Collège de Moroni',
                'birth_year': 2011,
                'parental_consent_granted': True
            }
        )

        student2, _ = Student.objects.get_or_create(
            first_name='Amina',
            last_name='Mohamed',
            parent=parent1,
            defaults={
                'school_level': Student.SchoolLevel.PRIMAIRE,
                'grade': 'CM2',
                'island': Student.Island.NGAZIDJA,
                'city': 'Moroni',
                'school_name': 'École Primaire de Mtsangani',
                'birth_year': 2015,
                'parental_consent_granted': True
            }
        )

        # 5. Demandes de soutien
        req1, _ = SupportRequest.objects.get_or_create(
            student=student1,
            defaults={
                'requested_by': parent1,
                'difficulties_description': 'Difficultés de méthode et de calcul en algèbre et géométrie. Brevet en fin d\'année scolaire.',
                'pedagogical_goals': 'Consolider les bases de factorisation et réussir les épreuves de contrôle continu.',
                'format_preference': SupportRequest.Format.EITHER,
                'availabilities': 'Mercredi après-midi ou Samedi matin',
                'urgency': SupportRequest.Urgency.EXAM,
                'status': SupportRequest.Status.MATCHED,
                'coordinator_notes': 'Demande urgente validée. Échéance Brevet.'
            }
        )
        req1.subjects.set([subject_objs['Mathématiques']])

        req2, _ = SupportRequest.objects.get_or_create(
            student=student2,
            defaults={
                'requested_by': parent1,
                'difficulties_description': 'Lecture fluide et conjugaison des temps du passé en français.',
                'pedagogical_goals': 'Améliorer l\'expression écrite et la confiance en soi avant l\'entrée en 6ème.',
                'format_preference': SupportRequest.Format.REMOTE,
                'availabilities': 'Samedi après-midi ou Dimanche',
                'urgency': SupportRequest.Urgency.MEDIUM,
                'status': SupportRequest.Status.IN_MATCHING,
                'coordinator_notes': 'En attente d\'attribution de bénévole disponible pour le primaire.'
            }
        )
        req2.subjects.set([subject_objs['Français']])

        # 6. Missions publiques (F04 anonymisées style JeVeuxAider)
        mission1 = PublicMission.objects.filter(
            title="Je suis étudiant et je réalise du tutorat en collège 2h/semaine"
        ).first()
        if not mission1:
            mission1, _ = PublicMission.objects.get_or_create(
                title="Je suis étudiant et je réalise du tutorat en collège 2h/semaine",
                defaults={
                'published_by': "Ebru B., Ayoub B.",
                'organization_name': "Solidarité Éducative Comores",
                'organization_description': "Créée pour lutter contre les fractures scolaires, Solidarité Éducative agit à travers des programmes d'accompagnement bénévole en ligne et en présentiel dans les établissements partenaires aux Comores. Notre méthode simple et éprouvée : un bénévole accompagne 1h30 à 2h par semaine un élève pour consolider ses bases, développer sa méthode et lui redonner confiance.",
                'activity_type': "Soutien scolaire & Tutorat",
                'target_public': "Collégiens (6e à 3e - Préparation Brevet)",
                'subject': subject_objs['Français'],
                'school_level': 'Collège (3ème)',
                'island': 'Grande Comore (Ngazidja)',
                'city': 'Moroni, Iconi, Mitsamiouli',
                'intervention_zone_details': "Moroni : Collège de Moroni Sud • Iconi : Collège Communal • Mitsamiouli : Collège Rural • Antenne en ligne",
                'format': PublicMission.Format.EITHER,
                'prerequisites': "Mission ouverte aux étudiants, enseignants et professionnels bienveillants. Maîtrise des fondamentaux du français et pédagogie patiente.",
                'description': "Accompagnement méthodique d'un petit groupe d'élèves de collège pour préparer leur brevet et surmonter leurs difficultés en lecture et expression écrite.",
                'presentation_full': """Bonjour,
Tout d'abord nous vous remercions de prendre ce temps pour nous lire :)

L'association recherche des bénévoles engagés pour intégrer notre programme de tutorat dans les collèges partenaires. Nous proposons d'intervenir, selon vos disponibilités, à travers un rendez-vous hebdomadaire de 1h30 à 2h pour accompagner un élève ou un petit groupe de la 6e à la 3e dans leur réussite scolaire.

Qu'est-ce que cette réussite ?
Pour notre équipe, c'est réduire les inégalités scolaires en agissant sur la motivation, la méthode de travail développée par vos élèves et la régularité de vos rendez-vous ! Les bénéfices sont multiples : des progrès académiques concrets, un éveil culturel et un repère bienveillant.

Pour nos bénévoles, les compétences développées sont valorisables dans le monde professionnel et l'expérience humaine restera gravée comme un formidable marqueur d'impact social.""",
                'steps_to_join': """Rassurez-vous, notre équipe locale organise une réunion d'information préalable pour répondre à toutes vos questions avant tout engagement.
Une rapide formation aux outils méthodologiques et à la charte éthique sera dispensée.
Enfin, notre coordinateur vous accompagne tout au long de l'année scolaire.""",
                'practical_details': """Vous n'êtes pas seuls ! Notre équipe vous accueille dans l'établissement ou vous guide pour les séances en visiophonie/téléphone. Nous partageons des ressources adaptées et assurons des points d'étape réguliers.
Il n'y a pas d'accompagnement les dimanches et jours fériés.""",
                'benefits': "Attestation officielle d'engagement bénévole et de compétences transversales développées délivrée en fin d'année.",
                'expected_commitment': '2h par semaine',
                'status': PublicMission.Status.OPEN,
                'related_request': req2,
                'deadline': date.today() + timedelta(days=21)
            }
            )

        mission2 = PublicMission.objects.filter(
            title="Accompagnement en Sciences Physiques - Lycée (Terminale C/D)"
        ).first()
        if not mission2:
            mission2, _ = PublicMission.objects.get_or_create(
                title="Accompagnement en Sciences Physiques - Lycée (Terminale C/D)",
                defaults={
                'published_by': "Dr. Nassim M., Coordination Bac",
                'organization_name': "Lycée Saïd Mohamed Cheikh",
                'organization_description': "Établissement d'enseignement secondaire de référence aux Comores, partenaire du réseau Solidarité Éducative pour le mentorat des séries scientifiques.",
                'activity_type': "Mentorat scientifique intensif",
                'target_public': "Lycéens en Terminale Scientifique (C & D)",
                'subject': subject_objs['Physique-Chimie'],
                'school_level': 'Lycée (Terminale)',
                'island': 'Anjouan (Ndzuwani)',
                'city': 'Mutsamudu',
                'intervention_zone_details': "Mutsamudu : Lycée Technique et Général • Domoni : Salle d'étude communale • Formule distancielle pour la diaspora",
                'format': PublicMission.Format.EITHER,
                'prerequisites': "Étudiants en sciences, élèves-ingénieurs ou professeurs de physique-chimie. Rigueur scientifique et capacité de vulgarisation.",
                'description': "Préparation intensive au Baccalauréat comorien : révision des notions d'optique, de mécanique newtonienne, d'électricité et cinétique chimique.",
                'presentation_full': "Offrez à un futur bachelier l'accompagnement nécessaire pour décrocher sa mention au Bac et réussir son orientation vers l'enseignement supérieur.",
                'steps_to_join': "Entretien pédagogique préalable avec le coordinateur scientifique et transmission des sujets d'annales corrigés.",
                'practical_details': "Séances de 2h le samedi matin ou créneaux flexibles en semaine en distanciel.",
                'benefits': "Reconnaissance académique et mise en réseau avec les équipes éducatives comoriennes.",
                'expected_commitment': '2h par semaine',
                'status': PublicMission.Status.OPEN,
                'deadline': date.today() + timedelta(days=14)
            }
        )

        # 7. Binôme (Matching validé F06)
        pairing1 = Pairing.objects.filter(
            student=student1,
            volunteer=vol1,
            subject=subject_objs['Mathématiques'],
        ).first()
        if not pairing1:
            pairing1 = Pairing.objects.create(
                student=student1,
                volunteer=vol1,
                subject=subject_objs['Mathématiques'],
                coordinator=coordinator,
                support_request=req1,
                status=Pairing.Status.ACTIVE,
                weekly_frequency='1 séance de 1h30 chaque samedi',
                general_goals='Révision du programme de 3ème et méthodologie de résolution d\'exercices brevet.'
            )

        # 8. Objectifs pédagogiques F09
        if not LearningObjective.objects.filter(student=student1, subject=subject_objs['Mathématiques'], description__startswith="Maîtriser le théorème").exists():
            LearningObjective.objects.create(
                student=student1,
                subject=subject_objs['Mathématiques'],
                description="Maîtriser le théorème de Pythagore et sa réciproque dans les configurations complexes.",
                status=LearningObjective.Status.ACHIEVED,
                target_date=date.today() - timedelta(days=7),
                evaluation_notes='Objectif validé lors de la séance 2. L\'élève applique la méthode sans hésitation.'
            )

        if not LearningObjective.objects.filter(student=student1, subject=subject_objs['Mathématiques'], description__startswith="Résoudre des équations").exists():
            LearningObjective.objects.create(
                student=student1,
                subject=subject_objs['Mathématiques'],
                description="Résoudre des équations du premier degré à une inconnue avec fractions.",
                status=LearningObjective.Status.IN_PROGRESS,
                target_date=date.today() + timedelta(days=14),
                evaluation_notes='En bonne voie. Reste à automatiser les réductions au même dénominateur.'
            )

        # 9. Séances et Comptes Rendus (F07, F08)
        past_session = TutoringSession.objects.filter(
            pairing=pairing1,
            title="Séance 1 : Théorème de Pythagore & Calcul littéral"
        ).first()
        if not past_session:
            past_session = TutoringSession.objects.create(
                pairing=pairing1,
                title="Séance 1 : Théorème de Pythagore & Calcul littéral",
                scheduled_at=timezone.now() - timedelta(days=7),
                duration_minutes=90,
                mode=TutoringSession.Mode.REMOTE,
                location_or_link='Appel WhatsApp / Partage photo exercices',
                status=TutoringSession.Status.COMPLETED
            )

        if not SessionReport.objects.filter(session=past_session).exists():
            SessionReport.objects.create(
                session=past_session,
                attendance=SessionReport.Attendance.PRESENT,
                duration_actual_minutes=90,
                topics_covered='Rappels sur le triangle rectangle, calcul de l\'hypoténuse et rédaction rigoureuse.',
                exercises_done='Exercices 12 à 15 du manuel Comores 3ème.',
                understanding_level=SessionReport.UnderstandingLevel.GOOD,
                remaining_difficulties='Quelques confusions lors du passage sous la racine carrée, bien rectifiées.',
                next_steps='Passer aux équations simples la semaine prochaine.'
            )

        next_session = TutoringSession.objects.filter(
            pairing=pairing1,
            title="Séance 2 : Équations et inéquations du premier degré"
        ).first()
        if not next_session:
            next_session = TutoringSession.objects.create(
                pairing=pairing1,
                title="Séance 2 : Équations et inéquations du premier degré",
                scheduled_at=timezone.now() + timedelta(days=3),
                duration_minutes=90,
                mode=TutoringSession.Mode.REMOTE,
                location_or_link='Appel WhatsApp',
                status=TutoringSession.Status.SCHEDULED
            )

        # 10. Carnet de liaison (F11)
        if not LiaisonNote.objects.filter(pairing=pairing1, author=vol1).exists():
            LiaisonNote.objects.create(
                pairing=pairing1,
                author=vol1,
                message="Bonjour Mme Ibrahim, votre fils a fait d'excellents progrès sur Pythagore aujourd'hui. Pour la prochaine séance de samedi, je lui ai demandé de relire les définitions de la page 42."
            )
        if not LiaisonNote.objects.filter(pairing=pairing1, author=parent1).exists():
            LiaisonNote.objects.create(
                pairing=pairing1,
                author=parent1,
                message="Merci beaucoup Aminata, il a retrouvé confiance en lui et a refait ses exercices avec entrain hier soir !"
            )

        # 11. CMS Contenus (Pages, Articles, Indicateurs, FAQ, Témoignages, Configuration site)
        SiteSettings.get_solo()
        KeyMetric.objects.update_or_create(
            label="Élèves accompagnés",
            defaults={'value': '142', 'icon': 'Users', 'image_url': '/images/hero-mentoring.jpg', 'order': 1}
        )
        KeyMetric.objects.update_or_create(
            label="Bénévoles mobilisés",
            defaults={'value': '48', 'icon': 'Heart', 'image_url': '/images/collaborative-learning.jpg', 'order': 2}
        )
        KeyMetric.objects.update_or_create(
            label="Séances de soutien réalisées",
            defaults={'value': '890', 'icon': 'BookOpen', 'image_url': '/images/online-tutoring.jpg', 'order': 3}
        )
        KeyMetric.objects.update_or_create(
            label="Taux d'assiduité",
            defaults={'value': '95%', 'icon': 'Award', 'image_url': '/images/student-success.jpg', 'order': 4}
        )

        Article.objects.get_or_create(
            title="Lancement du programme pilote de solidarité scolaire aux Comores",
            defaults={
                'category': Article.Category.NEWS,
                'excerpt': "Piloté par le Bureau de l'association (Comores & Diaspora), le projet pilote démarre en Grande Comore pour offrir un soutien scolaire bénévole gratuit aux élèves.",
                'content': "Le projet solidaire éducatif déploie ses premières actions pilotes à Moroni. En associant familles, enseignants et bénévoles dévoués, nous voulons donner à chaque enfant comorien toutes les chances de réussir, quel que soit son milieu familial ou ses moyens financiers.\n\nChaque accompagnement fait l'objet d'un suivi documenté, régulier et sécurisé avec l'adhésion à notre charte de protection des mineurs.",
                'author_name': 'Nassur Ali'
            }
        )

        Article.objects.get_or_create(
            title="Comment fonctionne l'accompagnement à distance avec nos bénévoles ?",
            defaults={
                'category': Article.Category.PEDAGOGY,
                'excerpt': 'Grâce à des outils légers et adaptés aux connexions mobiles (WhatsApp, fiches pédagogiques hors-ligne), nos binômes progressent semaine après semaine.',
                'content': "Face aux défis de connectivité parfois présents dans les îles, notre plateforme privilégie la simplicité : pas de logiciels lourds, des séances cadrées et des comptes rendus concis pour assurer une progression continue.",
                'author_name': 'Dr. Mariama Mbae'
            }
        )

        Testimonial.objects.update_or_create(
            name="Fatima Ibrahim",
            defaults={
                'role': "Parent d'élève au collège Moroni Sud",
                'role_type': Testimonial.RoleType.PARENT,
                'quote': "Grâce au bénévole qui aide mon fils chaque samedi en français et méthodologie, ses notes ont grimpé de 4 points et il a repris confiance avant son examen du Brevet. Un immense soulagement pour notre famille !",
                'avatar_url': 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80',
                'location': 'Moroni, Grande Comore',
                'mission': mission1,
                'rating': 5,
                'is_featured': True,
                'is_published': True,
                'order': 1,
            }
        )

        Testimonial.objects.update_or_create(
            name="Aminata Mohamed",
            defaults={
                'role': "Étudiante en Master FLE & Tutrice bénévole",
                'role_type': Testimonial.RoleType.VOLUNTEER,
                'quote': "Accompagner un élève 2h par semaine à distance est l'expérience la plus gratifiante de mon parcours étudiant. Les outils sont fluides, l'équipe sur place aux Comores est disponible, et voir les progrès en direct est formidable.",
                'avatar_url': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
                'location': 'Lyon (Diaspora) & Moroni',
                'mission': mission1,
                'rating': 5,
                'is_featured': True,
                'is_published': True,
                'order': 2,
            }
        )

        Testimonial.objects.update_or_create(
            name="Youssouf Ali",
            defaults={
                'role': "Professeur certifié & Mentor bénévole",
                'role_type': Testimonial.RoleType.VOLUNTEER,
                'quote': "La plateforme permet un suivi pédagogique rigoureux. Je prépare les fiches de révision et partage des exercices concrets. Le décalage horaire se gère facilement et l'impact sur l'estime de l'enfant est immédiat.",
                'avatar_url': 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
                'location': 'Marseille & Iconi',
                'mission': mission1,
                'rating': 5,
                'is_featured': True,
                'is_published': True,
                'order': 3,
            }
        )

        Testimonial.objects.update_or_create(
            name="Nassim K.",
            defaults={
                'role': "Élève de 3ème accompagné (Session 2026)",
                'role_type': Testimonial.RoleType.STUDENT,
                'quote': "Avant je bloquais sur les rédactions et la grammaire. Mon tuteur m'explique calmement sans me juger. Maintenant j'ose lever la main en classe et je vise la mention au Brevet !",
                'avatar_url': 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=300&q=80',
                'location': 'Mitsamiouli, Ngazidja',
                'mission': mission1,
                'rating': 5,
                'is_featured': True,
                'is_published': True,
                'order': 4,
            }
        )

        Testimonial.objects.update_or_create(
            name="Aïcha Daoud",
            defaults={
                'role': "Ingénieure télécoms & Bénévole Mathématiques",
                'role_type': Testimonial.RoleType.VOLUNTEER,
                'quote': "Transmettre la passion des sciences aux collégiennes comoriennes me tient à cœur. Solidarité Éducative offre un cadre transparent et sécurisé pour s'engager utilement.",
                'avatar_url': 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
                'location': 'Paris 14e',
                'mission': mission2,
                'rating': 5,
                'is_featured': True,
                'is_published': True,
                'order': 5,
            }
        )

        FAQItem.objects.get_or_create(
            question="Le soutien scolaire est-il totalement gratuit pour les familles ?",
            defaults={
                'answer': "Oui, l'accompagnement est 100% gratuit. Les bénévoles interviennent avec générosité et dévouement dans le cadre de notre association.",
                'order': 1
            }
        )

        FAQItem.objects.get_or_create(
            question="Comment garantissez-vous la sécurité et la protection des enfants ?",
            defaults={
                'answer': "Tous nos bénévoles signent obligatoirement une Charte de protection des mineurs, leurs profils sont validés manuellement par nos coordinateurs, et les parents sont systématiquement informés des dates et bilans des séances.",
                'order': 2
            }
        )

        # 11. Finances & Transparence (F13, F20)
        FinancialCampaign.objects.get_or_create(
            title="Campagne Pilote 2026 : Matériel scolaire et connectivité",
            defaults={
                'description': "Financement de forfaits internet mobiles pour les élèves défavorisés, impression de manuels de révision et logistique des binômes.",
                'target_amount_eur': 5000.00,
                'start_date': date(2026, 1, 1),
                'end_date': date(2026, 12, 31),
                'is_active': True
            }
        )

        Donation.objects.get_or_create(
            donor_name="Fondation Solidarité Océan Indien",
            amount=1500.00,
            currency='EUR',
            defaults={
                'is_anonymous': False,
                'status': Donation.Status.RECEIVED,
                'allocation': 'Supports pédagogiques & impressions',
                'payment_method': 'Virement bancaire',
                'received_at': date(2026, 2, 10)
            }
        )

        Donation.objects.get_or_create(
            donor_name="Association des Ressortissants Comoriens",
            amount=800.00,
            currency='EUR',
            defaults={
                'is_anonymous': False,
                'status': Donation.Status.RECEIVED,
                'allocation': 'Connectivité et forfaits 4G pour les élèves',
                'payment_method': 'Virement bancaire',
                'received_at': date(2026, 3, 1)
            }
        )

        Donation.objects.get_or_create(
            donor_name="Donateur anonyme solidaire",
            amount=250.00,
            currency='EUR',
            defaults={
                'is_anonymous': True,
                'status': Donation.Status.RECEIVED,
                'allocation': 'Frais généraux',
                'payment_method': 'Carte bancaire',
                'received_at': date(2026, 3, 15)
            }
        )

        Expense.objects.get_or_create(
            title="Abonnements 4G & Recharges Téléphoniques pour 25 élèves",
            defaults={
                'category': Expense.Category.CONNECTIVITY,
                'amount': 450.00,
                'currency': 'EUR',
                'spent_at': date(2026, 2, 20),
                'receipt_reference': 'FACT-TEL-2026-01',
                'is_publicly_auditable': True
            }
        )

        Expense.objects.get_or_create(
            title="Impression livrets d'annales de mathématiques et français (Moroni)",
            defaults={
                'category': Expense.Category.PEDAGOGY,
                'amount': 320.00,
                'currency': 'EUR',
                'spent_at': date(2026, 3, 5),
                'receipt_reference': 'FACT-IMP-2026-04',
                'is_publicly_auditable': True
            }
        )

        # 12. Entreprises & Partenaires mécènes (CMS)
        partners_demo = [
            {
                'name': 'Telma Comores',
                'category': Partner.Category.TECH,
                'logo_url': 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=160&auto=format&fit=crop&q=80',
                'website_url': 'https://telma.km',
                'description': 'Forfaits internet 4G et connectivité mobile offerts pour les séances de soutien en visio.',
                'order': 1
            },
            {
                'name': 'Banque de Développement des Comores (BDC)',
                'category': Partner.Category.CORPORATE,
                'logo_url': 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=160&auto=format&fit=crop&q=80',
                'website_url': 'https://bdc-comores.com',
                'description': 'Mécénat pour l\'inclusion scolaire et bourses de manuels pour les élèves défavorisés.',
                'order': 2
            },
            {
                'name': 'TotalEnergies Comores',
                'category': Partner.Category.CORPORATE,
                'logo_url': 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=160&auto=format&fit=crop&q=80',
                'website_url': 'https://totalenergies.com',
                'description': 'Soutien logistique et fourniture de lampes solaires d\'étude pour les zones rurales.',
                'order': 3
            },
            {
                'name': 'SNPSF Comores',
                'category': Partner.Category.CORPORATE,
                'logo_url': 'https://images.unsplash.com/photo-1450133064473-71024230f91b?w=160&auto=format&fit=crop&q=80',
                'website_url': 'https://snpsf.km',
                'description': 'Facilitation de l\'inclusion numérique et appui aux centres de ressources éducatives.',
                'order': 4
            },
            {
                'name': 'Al-Qamar Holding',
                'category': Partner.Category.CORPORATE,
                'logo_url': 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=160&auto=format&fit=crop&q=80',
                'website_url': '',
                'description': 'Mécénat d\'entreprise et dotation de kits de rentrée scolaire pour les fratries aidées.',
                'order': 5
            },
            {
                'name': 'UNICEF Comores',
                'category': Partner.Category.INSTITUTIONAL,
                'logo_url': 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=160&auto=format&fit=crop&q=80',
                'website_url': 'https://unicef.org',
                'description': 'Partenaire institutionnel pour le droit universel à une éducation de qualité aux Comores.',
                'order': 6
            },
        ]
        for p_data in partners_demo:
            Partner.objects.update_or_create(
                name=p_data['name'],
                defaults=p_data
            )

        if not BoardMember.objects.exists():
            pyramid_demo = [
                # 1. Niveau Plateforme (International)
                {
                    'user': coordinator,
                    'display_name': 'Nassur Ali',
                    'governance_level': BoardMember.GovernanceLevel.INTERNATIONAL,
                    'position': BoardMember.Position.PRESIDENT,
                    'country': 'Comores',
                    'pole': 'Vision, Représentation & Conseil International',
                    'mandate_period': '2026–2028',
                    'bio': 'Préside le conseil international et porte la stratégie éducative entre les Comores et la diaspora.',
                    'order': 1,
                },
                {
                    'user': safeguarding_officer,
                    'display_name': 'Dr. Mariama Mbae',
                    'governance_level': BoardMember.GovernanceLevel.INTERNATIONAL,
                    'position': BoardMember.Position.SECRETARY,
                    'country': 'Comores',
                    'pole': 'Secrétariat général & Protection des mineurs',
                    'mandate_period': '2026–2028',
                    'bio': 'Garante du cadre déontologique, de la charte éthique et des conseils de gouvernance.',
                    'order': 2,
                },
                {
                    'user': financial_officer,
                    'display_name': 'Karim Soilihi',
                    'governance_level': BoardMember.GovernanceLevel.INTERNATIONAL,
                    'position': BoardMember.Position.TREASURER,
                    'country': 'France',
                    'pole': 'Conseil des représentants de pays • Budget & Dons',
                    'mandate_period': '2026–2028',
                    'bio': 'Représentant France au Conseil international ; supervise le budget et la transparence des dons.',
                    'order': 3,
                },
                # 2. Niveau Pays
                {
                    'user': coordinator,
                    'display_name': 'Salim Abdallah',
                    'governance_level': BoardMember.GovernanceLevel.COUNTRY,
                    'position': BoardMember.Position.NATIONAL_COORDINATOR,
                    'country': 'Comores',
                    'pole': 'Coordination nationale (4 îles)',
                    'mandate_period': '2026–2028',
                    'bio': 'Siège au conseil international et coordonne les représentants des îles aux Comores.',
                    'order': 4,
                },
                {
                    'user': None,
                    'display_name': 'Nadia Ibrahim',
                    'governance_level': BoardMember.GovernanceLevel.COUNTRY,
                    'position': BoardMember.Position.NATIONAL_COORDINATOR,
                    'country': 'France',
                    'pole': 'Bureau & Partenariats (Diaspora)',
                    'mandate_period': '2026–2028',
                    'bio': 'Mobilise les bénévoles, universités et relais associatifs en France métropolitaine.',
                    'order': 5,
                },
                # 3. Niveau Île
                {
                    'user': None,
                    'display_name': 'Amina Said Hassane',
                    'governance_level': BoardMember.GovernanceLevel.ISLAND,
                    'position': BoardMember.Position.ISLAND_REPRESENTATIVE,
                    'country': 'Comores',
                    'island': 'Ngazidja',
                    'pole': 'Conseil national • Grande Comore',
                    'mandate_period': '2026–2028',
                    'bio': "Suit l'activité des référents de village à Ngazidja et valide les besoins scolaires locaux.",
                    'order': 6,
                },
                {
                    'user': None,
                    'display_name': 'Moussa Anli',
                    'governance_level': BoardMember.GovernanceLevel.ISLAND,
                    'position': BoardMember.Position.ISLAND_REPRESENTATIVE,
                    'country': 'Comores',
                    'island': 'Ndzuwani',
                    'pole': 'Conseil national • Anjouan',
                    'mandate_period': '2026–2028',
                    'bio': "Coordonne les relais pédagogiques d'Anjouan et remonte les priorités au niveau national.",
                    'order': 7,
                },
                {
                    'user': None,
                    'display_name': 'Zainaba Mohamed',
                    'governance_level': BoardMember.GovernanceLevel.ISLAND,
                    'position': BoardMember.Position.ISLAND_REPRESENTATIVE,
                    'country': 'Comores',
                    'island': 'Mwali',
                    'pole': 'Conseil national • Mohéli',
                    'mandate_period': '2026–2028',
                    'bio': 'Accompagne les équipes locales de Mohéli et facilite les sessions de tutorat.',
                    'order': 8,
                },
                {
                    'user': None,
                    'display_name': 'Hakim Bacar',
                    'governance_level': BoardMember.GovernanceLevel.ISLAND,
                    'position': BoardMember.Position.ISLAND_REPRESENTATIVE,
                    'country': 'Comores',
                    'island': 'Maore',
                    'pole': 'Conseil national • Mayotte',
                    'mandate_period': '2026–2028',
                    'bio': "Assure la liaison éducative et solidaire sur l'île de Maore.",
                    'order': 9,
                },
                # 4. Niveau Village
                {
                    'user': None,
                    'display_name': 'Fadhuila Youssouf',
                    'governance_level': BoardMember.GovernanceLevel.VILLAGE,
                    'position': BoardMember.Position.VILLAGE_REFERENT,
                    'country': 'Comores',
                    'island': 'Ngazidja',
                    'village': 'Moroni',
                    'pole': 'Relais familles & lycées de Moroni',
                    'mandate_period': '2026–2028',
                    'bio': 'Premier point de contact des parents, enseignants et élèves sur le secteur de Moroni.',
                    'order': 10,
                },
                {
                    'user': None,
                    'display_name': 'Soulaimana Ali',
                    'governance_level': BoardMember.GovernanceLevel.VILLAGE,
                    'position': BoardMember.Position.VILLAGE_REFERENT,
                    'country': 'Comores',
                    'island': 'Ngazidja',
                    'village': 'Mitsamiouli',
                    'pole': 'Relais nord Grande Comore',
                    'mandate_period': '2026–2028',
                    'bio': 'Identifie les besoins scolaires dans les collèges et accompagne les familles de Mitsamiouli.',
                    'order': 11,
                },
                {
                    'user': None,
                    'display_name': 'Chadia Soilihi',
                    'governance_level': BoardMember.GovernanceLevel.VILLAGE,
                    'position': BoardMember.Position.VILLAGE_REFERENT,
                    'country': 'Comores',
                    'island': 'Ndzuwani',
                    'village': 'Mutsamudu',
                    'pole': 'Relais Mutsamudu & environs',
                    'mandate_period': '2026–2028',
                    'bio': 'Coordonne les créneaux locaux et suit les binômes actifs à Mutsamudu.',
                    'order': 12,
                },
                {
                    'user': None,
                    'display_name': 'Toiha Ahmed',
                    'governance_level': BoardMember.GovernanceLevel.VILLAGE,
                    'position': BoardMember.Position.VILLAGE_REFERENT,
                    'country': 'Comores',
                    'island': 'Mwali',
                    'village': 'Fomboni',
                    'pole': 'Relais Fomboni',
                    'mandate_period': '2026–2028',
                    'bio': 'Assure le lien quotidien entre familles, enseignants et mentors à Fomboni.',
                    'order': 13,
                },
                # 5. Représentation transversale
                {
                    'user': None,
                    'display_name': 'Inès Mchangama',
                    'governance_level': BoardMember.GovernanceLevel.TRANSVERSAL,
                    'position': BoardMember.Position.DIASPORA_REPRESENTATIVE,
                    'country': 'France',
                    'transversal_college': 'Diaspora',
                    'pole': 'Représentation Diaspora (France)',
                    'mandate_period': '2026–2028',
                    'bio': 'Porte la voix des mentors et donateurs de la diaspora au sein des instances.',
                    'order': 14,
                },
                {
                    'user': None,
                    'display_name': 'Prof. Boinali Said',
                    'governance_level': BoardMember.GovernanceLevel.TRANSVERSAL,
                    'position': BoardMember.Position.TEACHER_REPRESENTATIVE,
                    'country': 'Comores',
                    'transversal_college': 'Enseignants',
                    'pole': 'Collège des enseignants sur place',
                    'mandate_period': '2026–2028',
                    'bio': 'Veille à la cohérence entre le tutorat bénévole et les programmes scolaires officiels.',
                    'order': 15,
                },
                {
                    'user': volunteer1,
                    'display_name': 'Amina Hassan',
                    'governance_level': BoardMember.GovernanceLevel.TRANSVERSAL,
                    'position': BoardMember.Position.VOLUNTEER_REPRESENTATIVE,
                    'country': 'Comores',
                    'transversal_college': 'Mentors bénévoles',
                    'pole': 'Collège des mentors bénévoles',
                    'mandate_period': '2026–2028',
                    'bio': "Représente les tuteurs bénévoles, recueille leurs retours d'expérience et propose des outils.",
                    'order': 16,
                },
            ]
            for bm_data in pyramid_demo:
                BoardMember.objects.create(**bm_data)

        if not HeroSlide.objects.exists():
            HeroSlide.objects.create(
                badge='Programme Pilote 2026 • Bureau & Coordination Comores – Diaspora',
                title='Offrons un soutien scolaire bienveillant et gratuit.',
                subtitle="Nous mettons en relation des élèves du primaire, collège et lycée avec des bénévoles engagés (étudiants, enseignants, diaspora) pour un accompagnement méthodique, régulier et sécurisé.",
                image_url='/images/hero-mentoring.jpg',
                tag_left='Accompagnement individualisé & bienveillant',
                tag_right='100% gratuit • Présentiel & Visio',
                order=1,
            )
            HeroSlide.objects.create(
                badge='Solidarité Diaspora & Enseignants locaux',
                title='Partagez 1h à 2h par semaine avec un élève aux Comores.',
                subtitle="Rejoignez notre équipe de mentors bénévoles pour accompagner des élèves motivés en mathématiques, français ou sciences, en présentiel ou à distance.",
                image_url='/images/collaborative-learning.jpg',
                tag_left='Carnet de liaison numérique inclus',
                tag_right='Ngazidja • Ndzuwani • Mwali',
                order=2,
            )
            HeroSlide.objects.create(
                badge='Sécurité, Méthode & Transparence',
                title='Un suivi pédagogique documenté et encadré pour chaque famille.',
                subtitle="Dossiers anonymisés, charte éthique de protection des mineurs et transparence financière totale sur l'ensemble des dons.",
                image_url='/images/online-tutoring.jpg',
                tag_left='Dossiers élèves protégés',
                tag_right='Suivi hebdomadaire des progrès',
                order=3,
            )

        self.stdout.write(self.style.SUCCESS("Données de démonstration créées avec succès !"))
