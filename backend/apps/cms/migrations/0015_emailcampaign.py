from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('cms', '0014_partner_logo'),
    ]

    operations = [
        migrations.CreateModel(
            name='EmailCampaign',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('category', models.CharField(choices=[('BIRTHDAY', 'Anniversaire'), ('EVENT', 'Événement & Rencontre'), ('NEWSLETTER', 'Infolettre & Actualités'), ('THANKS', 'Remerciements & Mécénat'), ('ONBOARDING', 'Bienvenue & Relance'), ('VOLUNTEER_CALL', 'Appel à bénévoles'), ('PARTNER', 'Partenaires & Institutions'), ('CUSTOM', 'Communication libre')], default='EVENT', max_length=30, verbose_name='Catégorie')),
                ('audience', models.CharField(choices=[('ALL_ACTIVE', 'Tous les utilisateurs actifs'), ('VOLUNTEERS', 'Mentors bénévoles'), ('PARENTS', 'Familles, Parents & Enseignants'), ('MEMBERS', 'Membres adhérents & Bureau'), ('STAFF', 'Équipe Coordination & Admin'), ('CUSTOM', 'Destinataires manuels uniquement')], default='ALL_ACTIVE', max_length=30, verbose_name='Public cible')),
                ('custom_emails', models.TextField(blank=True, help_text='Séparez les adresses par une virgule ou un retour à la ligne.', verbose_name='Adresses e-mail complémentaires / spécifiques')),
                ('subject', models.CharField(max_length=200, verbose_name='Objet de l’e-mail')),
                ('preheader', models.CharField(blank=True, max_length=200, verbose_name='Texte d’aperçu (preheader)')),
                ('greeting', models.CharField(default='Bonjour {prenom},', help_text='Variables disponibles : {prenom}, {nom}, {nom_complet}.', max_length=160, verbose_name='Salutation')),
                ('intro_body', models.TextField(help_text='Séparez les paragraphes par une ligne vide. Variables : {prenom}, {nom}, {nom_complet}.', verbose_name='Message principal')),
                ('highlight_items', models.TextField(blank=True, help_text='Une ligne par information au format "Libellé : Valeur" (ex : Date : Samedi 28 décembre).', verbose_name='Encadré informations clés (optionnel)')),
                ('cta_label', models.CharField(blank=True, max_length=120, verbose_name='Texte du bouton (optionnel)')),
                ('cta_url', models.CharField(blank=True, max_length=500, verbose_name='Lien du bouton (URL ou /route)')),
                ('outro_body', models.TextField(blank=True, verbose_name='Conclusion (optionnel)')),
                ('signature', models.CharField(default="L'équipe JeMentore (jementore.fr)", max_length=160, verbose_name='Signature')),
                ('status', models.CharField(choices=[('DRAFT', 'Brouillon'), ('SENT', 'Envoyée')], default='DRAFT', max_length=20, verbose_name='Statut')),
                ('sent_at', models.DateTimeField(blank=True, null=True, verbose_name='Envoyée le')),
                ('sent_count', models.PositiveIntegerField(default=0, verbose_name='Destinataires notifiés')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('last_sent_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='sent_email_campaigns', to=settings.AUTH_USER_MODEL, verbose_name='Envoyée par')),
            ],
            options={
                'verbose_name': 'Campagne E-mail CMS',
                'verbose_name_plural': 'Campagnes & Modèles E-mails CMS',
                'ordering': ['-updated_at', '-id'],
            },
        ),
    ]
