from datetime import date
from io import BytesIO
import tempfile
from PIL import Image
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from apps.cms.models import BoardMember, EmailCampaign, HeroSlide, KeyMetric, Partner, SiteSettings

User = get_user_model()


class SiteSettingsCmsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='cms_admin',
            email='cms_admin@test.km',
            password='password123',
            role=User.Role.ADMIN,
            email_verified=True,
        )
        self.volunteer = User.objects.create_user(
            username='cms_vol',
            email='cms_vol@test.km',
            password='password123',
            role=User.Role.VOLUNTEER,
            email_verified=True,
        )

    def test_public_can_read_site_settings(self):
        res = self.client.get('/api/cms/settings/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('hero_title', res.data)
        self.assertIn('director_name', res.data)
        self.assertIn('about_title', res.data)

    def test_only_cms_manager_can_update_site_settings(self):
        self.client.force_authenticate(user=self.volunteer)
        res_forbidden = self.client.patch(
            '/api/cms/settings/manage/',
            {'director_name': 'Pirate'},
            format='json',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res_ok = self.client.patch(
            '/api/cms/settings/manage/',
            {
                'hero_title': 'Nouveau titre CMS',
                'director_name': 'Nassur Ali',
                'director_role': 'Directeur Général',
                'director_photo': '/images/hero-mentoring.jpg',
                'director_quote': 'Tous unis pour la réussite scolaire.',
            },
            format='json',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        settings_obj = SiteSettings.get_solo()
        self.assertEqual(settings_obj.hero_title, 'Nouveau titre CMS')
        self.assertEqual(settings_obj.director_name, 'Nassur Ali')
        self.assertEqual(settings_obj.director_photo, '/images/hero-mentoring.jpg')

    def test_key_metric_persists_image_url(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/cms/metrics/manage/',
            {
                'label': 'Élèves actifs',
                'value': '200',
                'icon': 'Users',
                'image_url': '/images/student-success.jpg',
                'description': 'Suivi régulier',
                'order': 1,
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        metric = KeyMetric.objects.get(pk=res.data['id'])
        self.assertEqual(metric.image_url, '/images/student-success.jpg')

    def test_board_member_appointment_auto_marks_member_and_serves_public(self):
        self.assertFalse(self.volunteer.is_association_member)
        self.volunteer.avatar_url = '/images/mentors-community.jpg'
        self.volunteer.save(update_fields=['avatar_url'])
        self.client.force_authenticate(user=self.admin)
        res_create = self.client.post(
            '/api/cms/board/manage/',
            {
                'user': self.volunteer.id,
                'position': BoardMember.Position.SECRETARY,
                'pole': 'Secrétariat général',
                'mandate_period': '2026–2028',
                'bio': 'Coordination administrative.',
                'order': 1,
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        self.volunteer.refresh_from_db()
        self.assertTrue(self.volunteer.is_association_member)
        self.assertEqual(res_create.data['effective_title'], 'Secrétaire général(e)')
        self.assertEqual(res_create.data['effective_photo_url'], '/images/mentors-community.jpg')

        # Lecture publique anonyme du Bureau
        self.client.force_authenticate(user=None)
        res_public = self.client.get('/api/cms/board/')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_public.data), 1)
        self.assertEqual(res_public.data[0]['position'], BoardMember.Position.SECRETARY)
        self.assertEqual(res_public.data[0]['effective_photo_url'], '/images/mentors-community.jpg')

    def test_board_member_pyramid_levels_and_territories(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/cms/board/manage/',
            {
                'display_name': 'Amina Hassan',
                'governance_level': BoardMember.GovernanceLevel.VILLAGE,
                'position': BoardMember.Position.VILLAGE_REFERENT,
                'country': 'Comores',
                'island': 'Ngazidja',
                'village': 'Moroni',
                'mandate_period': '2026–2028',
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['governance_level'], BoardMember.GovernanceLevel.VILLAGE)
        self.assertEqual(res.data['governance_level_display'], '4. Village / Localité')
        self.assertEqual(res.data['country'], 'Comores')
        self.assertEqual(res.data['island'], 'Ngazidja')
        self.assertEqual(res.data['village'], 'Moroni')

    def test_hero_slides_crud_and_public_list(self):
        self.client.force_authenticate(user=self.admin)
        s1 = self.client.post(
            '/api/cms/slides/manage/',
            {
                'badge': 'Slide 1',
                'title': 'Premier titre sur photo',
                'subtitle': 'Description du premier visuel',
                'image_url': '/images/hero-mentoring.jpg',
                'order': 1,
                'is_active': True,
            },
            format='json',
        )
        s2 = self.client.post(
            '/api/cms/slides/manage/',
            {
                'badge': 'Slide 2',
                'title': 'Deuxième titre différent',
                'subtitle': 'Autre texte sur la deuxième photo',
                'image_url': '/images/collaborative-learning.jpg',
                'order': 2,
                'is_active': True,
            },
            format='json',
        )
        self.assertEqual(s1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(s2.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=None)
        res_public = self.client.get('/api/cms/slides/')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_public.data), 2)
        self.assertEqual(res_public.data[1]['title'], 'Deuxième titre différent')

    def test_impact_report_pdf_returns_valid_pdf_binary(self):
        self.client.force_authenticate(user=None)
        res = self.client.get('/api/cms/impact-report/pdf/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res['Content-Type'], 'application/pdf')
        self.assertIn('rapport-impact-jementore.pdf', res['Content-Disposition'])
        self.assertTrue(res.content.startswith(b'%PDF-1.4'))
        self.assertIn(b'%%EOF', res.content[-32:])
        self.assertIn(b'Rapport Synthetique d\'Impact', res.content)

    def test_partner_logo_upload_and_removal(self):
        self.client.force_authenticate(user=self.admin)
        buf = BytesIO()
        Image.new('RGBA', (80, 40), color='navy').save(buf, format='PNG')
        buf.seek(0)
        logo_file = SimpleUploadedFile('partner-logo.png', buf.read(), content_type='image/png')

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                create_res = self.client.post(
                    '/api/cms/partners/',
                    {
                        'name': 'Université des Comores',
                        'category': Partner.Category.EDUCATION,
                        'is_active': True,
                        'logo': logo_file,
                    },
                    format='multipart',
                )
                self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
                partner_id = create_res.data['id']
                self.assertTrue(create_res.data['logo_display'].startswith('/media/partners/'))

                remove_res = self.client.patch(
                    f'/api/cms/partners/{partner_id}/',
                    {'remove_logo': True},
                    format='json',
                )
                self.assertEqual(remove_res.status_code, status.HTTP_200_OK)
                self.assertEqual(remove_res.data['logo_display'], '')

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_cms_email_campaign_crud_preview_and_send_with_logo(self):
        self.client.force_authenticate(user=self.admin)
        self.volunteer.first_name = 'Amina'
        self.volunteer.save(update_fields=['first_name'])

        # 1. Création d'une campagne Anniversaire depuis le CMS
        create_res = self.client.post(
            '/api/cms/emails/manage/',
            {
                'category': EmailCampaign.Category.BIRTHDAY,
                'audience': EmailCampaign.Audience.VOLUNTEERS,
                'custom_emails': 'invite@exemple.km',
                'subject': 'Joyeux anniversaire {prenom} !',
                'greeting': 'Cher/Chère {prenom},',
                'intro_body': 'Toute l’équipe JeMentore vous souhaite une belle journée.',
                'highlight_items': 'Occasion : Anniversaire',
                'cta_label': 'Mon espace',
                'cta_url': '/dashboard',
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        camp_id = create_res.data['id']
        self.assertEqual(create_res.data['estimated_recipients_count'], 2)

        # 2. Aperçu HTML
        prev_res = self.client.post('/api/cms/emails/preview/', create_res.data, format='json')
        self.assertEqual(prev_res.status_code, status.HTTP_200_OK)
        self.assertIn('Joyeux anniversaire Amina', prev_res.data['html'])
        self.assertIn('/logo.png', prev_res.data['html'])

        # 3. Envoi test puis diffusion
        test_res = self.client.post(
            f'/api/cms/emails/manage/{camp_id}/send/',
            {'test_email': 'qa@jementore.fr'},
            format='json',
        )
        self.assertEqual(test_res.status_code, status.HTTP_200_OK)
        self.assertEqual(test_res.data['sent_count'], 1)

        send_res = self.client.post(f'/api/cms/emails/manage/{camp_id}/send/', {}, format='json')
        self.assertEqual(send_res.status_code, status.HTTP_200_OK)
        self.assertEqual(send_res.data['sent_count'], 2)
        self.assertEqual(len(mail.outbox), 3)
        self.assertIn('cid:jementore-logo@jementore.fr', mail.outbox[-1].alternatives[0][0])

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_automated_birthday_and_holiday_emails_are_opt_in_and_idempotent(self):
        from .automation import ensure_default_automated_rules, run_automated_emails_for_date

        ensure_default_automated_rules()
        self.volunteer.first_name = 'Amina'
        self.volunteer.birth_date = date(2000, 12, 25)
        self.volunteer.save(update_fields=['first_name', 'birth_date'])

        # 1. Par défaut toutes les règles sont désactivées -> aucun envoi même le 25 décembre
        res_off = run_automated_emails_for_date(target_date=date(2026, 12, 25))
        self.assertEqual(res_off['total_sent'], 0)
        self.assertEqual(len(mail.outbox), 0)

        # 2. Activation via API admin : Anniversaire + Noël + Ramadan (date variable)
        self.client.force_authenticate(user=self.admin)
        list_res = self.client.get('/api/cms/automated-emails/')
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        rules_by_code = {r['code']: r for r in list_res.data}

        self.client.patch(
            f"/api/cms/automated-emails/{rules_by_code['birthday']['id']}/",
            {'is_enabled': True, 'audience': EmailCampaign.Audience.VOLUNTEERS},
            format='json',
        )
        self.client.patch(
            f"/api/cms/automated-emails/{rules_by_code['christmas']['id']}/",
            {'is_enabled': True, 'audience': EmailCampaign.Audience.VOLUNTEERS},
            format='json',
        )
        self.client.patch(
            f"/api/cms/automated-emails/{rules_by_code['ramadan']['id']}/",
            {'is_enabled': True, 'scheduled_date': '2026-02-18', 'audience': EmailCampaign.Audience.VOLUNTEERS},
            format='json',
        )

        # 3. Exécution pour le 25/12/2026 : 1 anniversaire (Amina) + 1 Noël (Amina)
        run_res = self.client.post(
            '/api/cms/automated-emails/run/',
            {'date': '2026-12-25'},
            format='json',
        )
        self.assertEqual(run_res.status_code, status.HTTP_200_OK)
        self.assertEqual(run_res.data['total_sent'], 2)
        self.assertEqual(len(mail.outbox), 2)

        # 4. Idempotence : relancer le même jour ne renvoie pas de doublon
        run_again = run_automated_emails_for_date(target_date=date(2026, 12, 25))
        self.assertEqual(run_again['total_sent'], 0)
        self.assertEqual(len(mail.outbox), 2)

        # 5. Fête à date variable (Ramadan) via la commande cron Django
        mail.outbox.clear()
        call_command('send_scheduled_celebration_emails', '--date', '2026-02-18')
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('Ramadan Mubarak Amina', mail.outbox[0].subject)
