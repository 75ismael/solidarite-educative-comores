import uuid
from django.conf import settings
from django.db import models
from django.utils.text import slugify

class PageContent(models.Model):
    slug = models.SlugField('Identifiant unique (slug)', unique=True, max_length=100)
    title = models.CharField('Titre de la page', max_length=200)
    subtitle = models.CharField('Sous-titre / Accroche', max_length=300, blank=True)
    content = models.TextField('Contenu principal (Markdown ou HTML)', blank=True)
    meta_description = models.CharField('Description SEO', max_length=255, blank=True)
    is_published = models.BooleanField('Publié', default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Page CMS'
        verbose_name_plural = 'Pages CMS'
        ordering = ['slug']

    def __str__(self):
        return f"{self.title} ({self.slug})"

class Article(models.Model):
    class Category(models.TextChoices):
        NEWS = 'NEWS', 'Actualité du projet'
        PEDAGOGY = 'PEDAGOGY', 'Pédagogie & Méthodes'
        COMMUNITY = 'COMMUNITY', 'Vie associative & Témoignages'

    title = models.CharField('Titre', max_length=255)
    slug = models.SlugField('Slug', unique=True, max_length=255, blank=True)
    category = models.CharField('Catégorie', max_length=20, choices=Category.choices, default=Category.NEWS)
    excerpt = models.TextField('Extrait / Résumé', max_length=400)
    content = models.TextField('Contenu complet')
    image_url = models.URLField('Image d\'illustration (URL)', blank=True)
    author_name = models.CharField('Nom de l\'auteur', max_length=100, default='Équipe Solidarité')
    is_published = models.BooleanField('Publié', default=True)
    published_at = models.DateTimeField('Date de publication', auto_now_add=True)

    class Meta:
        verbose_name = 'Article / Actualité'
        verbose_name_plural = 'Articles & Actualités'
        ordering = ['-published_at']

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.title)[:240] or f"article-{uuid.uuid4().hex[:6]}"
            slug = base_slug
            if Article.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base_slug}-{uuid.uuid4().hex[:5]}"
            self.slug = slug
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title

class KeyMetric(models.Model):
    label = models.CharField('Intitulé', max_length=100)
    value = models.CharField('Valeur (ex: 120+, 95%)', max_length=50)
    icon = models.CharField('Nom d\'icône (ex: Users, BookOpen, Heart, Award)', max_length=50, default='BookOpen')
    image_url = models.CharField('Image illustrative (URL ou /images/...)', max_length=500, blank=True)
    description = models.CharField('Explication complémentaire', max_length=200, blank=True)
    order = models.PositiveIntegerField('Ordre d\'affichage', default=0)
    is_active = models.BooleanField('Actif', default=True)

    class Meta:
        verbose_name = 'Indicateur clé d\'impact'
        verbose_name_plural = 'Indicateurs clés d\'impact'
        ordering = ['order']

    def __str__(self):
        return f"{self.label} : {self.value}"

class Testimonial(models.Model):
    class RoleType(models.TextChoices):
        VOLUNTEER = 'VOLUNTEER', 'Bénévole / Tuteur'
        STUDENT = 'STUDENT', 'Élève / Étudiant accompagné'
        PARENT = 'PARENT', 'Parent d\'élève'
        COORDINATOR = 'COORDINATOR', 'Équipe encadrante / Partenaire'

    name = models.CharField('Nom / Prénom', max_length=100)
    role = models.CharField('Statut (ex: Parent à Moroni, Bénévole en Mathématiques)', max_length=150)
    role_type = models.CharField(
        'Type d\'intervenant',
        max_length=20,
        choices=RoleType.choices,
        default=RoleType.VOLUNTEER
    )
    quote = models.TextField('Témoignage')
    photo = models.ImageField('Photo de profil (upload)', upload_to='testimonials/', blank=True, null=True)
    avatar_url = models.URLField('URL externe photo / avatar', blank=True, help_text="Lien image ou photo hébergée")
    location = models.CharField('Localité (ex: Moroni, Anjouan, Paris)', max_length=100, blank=True)
    mission = models.ForeignKey(
        'volunteering.PublicMission',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='testimonials',
        verbose_name='Mission associée'
    )
    rating = models.PositiveSmallIntegerField('Note / Satisfaction (1 à 5)', default=5)
    is_featured = models.BooleanField('Mettre en avant sur l\'accueil', default=True)
    is_published = models.BooleanField('Publié sur le site', default=True)
    order = models.PositiveIntegerField('Ordre d\'affichage', default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Témoignage'
        verbose_name_plural = 'Témoignages'
        ordering = ['order', '-created_at']

    def __str__(self):
        return f"{self.name} ({self.role})"

class FAQItem(models.Model):
    question = models.CharField('Question', max_length=300)
    answer = models.TextField('Réponse')
    category = models.CharField('Catégorie', max_length=100, default='Général')
    order = models.PositiveIntegerField('Ordre', default=0)
    is_published = models.BooleanField('Publié', default=True)

    class Meta:
        verbose_name = 'Question FAQ'
        verbose_name_plural = 'FAQ'
        ordering = ['order']

    def __str__(self):
        return self.question

class ContactMessage(models.Model):
    name = models.CharField('Nom complet', max_length=150)
    email = models.EmailField('Adresse e-mail')
    phone = models.CharField('Téléphone / WhatsApp', max_length=50, blank=True)
    subject = models.CharField('Objet du message', max_length=200)
    message = models.TextField('Message')
    is_addressed = models.BooleanField('Traité', default=False)
    created_at = models.DateTimeField('Date de réception', auto_now_add=True)

    class Meta:
        verbose_name = 'Message de contact'
        verbose_name_plural = 'Messages de contact'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.subject} - {self.name} ({self.created_at.strftime('%d/%m/%Y')})"

class Partner(models.Model):
    class Category(models.TextChoices):
        INSTITUTIONAL = 'INSTITUTIONAL', 'Partenaire Institutionnel'
        EDUCATION = 'EDUCATION', 'Éducation & Université'
        ASSOCIATION = 'ASSOCIATION', 'Association & Collectif'
        CORPORATE = 'CORPORATE', 'Mécénat & Entreprise'
        TECH = 'TECH', 'Connectivité & Numérique'

    name = models.CharField('Nom du partenaire / Entreprise', max_length=150)
    category = models.CharField(
        'Catégorie',
        max_length=30,
        choices=Category.choices,
        default=Category.CORPORATE
    )
    logo = models.ImageField(
        'Logo (fichier image)',
        upload_to='partners/',
        blank=True,
        null=True,
        help_text="Importez directement le logo (PNG, JPG ou WebP, max 5 Mo) ou renseignez une URL ci-dessous."
    )
    logo_url = models.URLField('URL du logo ou visuel', blank=True)
    website_url = models.URLField('Lien officiel du site web', blank=True)
    description = models.CharField(
        'Rôle ou apport dans le partenariat',
        max_length=255,
        blank=True,
        help_text="Ex: Mise à disposition de locaux, dotation de matériel, connectivité 4G"
    )
    contact_name = models.CharField('Nom du contact entreprise', max_length=120, blank=True)
    contact_email = models.EmailField('Email du contact pour validation', blank=True)
    contact_phone = models.CharField('Téléphone du contact', max_length=30, blank=True)
    order = models.PositiveIntegerField('Ordre d\'affichage', default=0)
    is_active = models.BooleanField(
        'Validé & affiché sur le site par l\'admin',
        default=False,
        help_text="Cochez cette case pour afficher publiquement le logo après validation par l'administrateur."
    )
    created_at = models.DateTimeField('Date de création / inscription', auto_now_add=True)

    class Meta:
        verbose_name = 'Partenaire / Entreprise'
        verbose_name_plural = 'Partenaires & Entreprises mécènes'
        ordering = ['order', 'name']

    def __str__(self):
        status = "En ligne" if self.is_active else "En attente admin"
        return f"{self.name} ({self.get_category_display()}) - [{status}]"

class Milestone(models.Model):
    year = models.CharField('Année ou période (ex: 2024, 2026, 2027+)', max_length=50)
    title = models.CharField('Titre du jalon historique', max_length=200)
    tag = models.CharField('Badge d\'étape (ex: Genèse, Pilote, Plateforme, Vision)', max_length=50, blank=True)
    description = models.TextField('Récit de cette étape historique')
    order = models.PositiveIntegerField('Ordre chronologique', default=0)
    is_active = models.BooleanField('Visible sur la frise', default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Jalon historique (Notre Histoire)'
        verbose_name_plural = 'Frise chronologique (Notre Histoire)'
        ordering = ['order', 'year']

    def __str__(self):
        return f"{self.year} - {self.title}"


class SiteStatus(models.Model):
    maintenance_mode = models.BooleanField(
        'Mode maintenance actif',
        default=False,
        help_text="Si activé, les visiteurs publics sont redirigés vers la page de maintenance (les administrateurs et coordinateurs gardent l'accès)."
    )
    maintenance_message = models.TextField(
        'Message affiché pendant la maintenance',
        default="Nous effectuons actuellement une mise à niveau technique de nos serveurs et de nos outils pédagogiques pour vous offrir un service toujours plus fluide et sécurisé."
    )
    estimated_duration = models.CharField(
        'Durée estimée',
        max_length=120,
        default="Moins de 30 minutes"
    )
    email_confirmation_expiry_hours = models.PositiveIntegerField(
        "Durée de validité du lien d'inscription (heures)",
        default=24,
        help_text="Nombre d'heures pendant lesquelles le lien de confirmation par e-mail reste valide."
    )
    otp_expiry_minutes = models.PositiveIntegerField(
        "Durée de validité du code OTP (minutes)",
        default=10,
        help_text="Nombre de minutes pendant lesquelles le code OTP de connexion sur un nouvel appareil reste valide."
    )
    updated_at = models.DateTimeField('Dernière mise à jour', auto_now=True)

    class Meta:
        verbose_name = 'État du site (Maintenance)'
        verbose_name_plural = 'État du site (Maintenance)'

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "🔴 Site en MAINTENANCE" if self.maintenance_mode else "🟢 Site EN LIGNE"


class SiteSettings(models.Model):
    """Contenus et visuels éditables de la page d'accueil et du site public (stockés en base)."""

    # 1. Hero Accueil
    hero_badge = models.CharField(
        'Badge Hero',
        max_length=160,
        default='Programme Pilote 2026 • Bureau & Coordination Comores – Diaspora',
    )
    hero_title = models.CharField(
        'Titre principal Hero',
        max_length=240,
        default='Offrons un soutien scolaire bienveillant et gratuit.',
    )
    hero_subtitle = models.TextField(
        'Sous-titre Hero',
        default=(
            'Nous mettons en relation des élèves du primaire, collège et lycée avec des bénévoles engagés '
            '(étudiants, enseignants, diaspora) pour un accompagnement méthodique, régulier et sécurisé.'
        ),
    )
    hero_image = models.CharField('Photo Hero (URL ou /images/...)', max_length=500, default='/images/hero-mentoring.jpg')
    hero_tag_left = models.CharField(
        'Pastille Hero gauche',
        max_length=140,
        default='Accompagnement individualisé & bienveillant',
    )
    hero_tag_right = models.CharField(
        'Pastille Hero droite',
        max_length=140,
        default='100% gratuit • Présentiel & Visio',
    )

    # 2. C'est quoi JeMentore ?
    about_badge = models.CharField('Badge Présentation', max_length=120, default="C'est quoi JeMentore ?")
    about_title = models.CharField(
        'Titre Présentation',
        max_length=240,
        default='Un accompagnement scolaire solidaire, structuré et gratuit pour chaque élève',
    )
    about_content = models.TextField(
        'Explication détaillée (séparer les paragraphes par une ligne vide)',
        default=(
            "JeMentore (Solidarité Éducative Comores) est une initiative associative qui met en relation des élèves "
            "du primaire, du collège et du lycée aux Comores avec des mentors bénévoles qualifiés — étudiants, "
            "enseignants et membres de la diaspora.\n\n"
            "Chaque élève bénéficie d'un binôme adapté à son niveau, ses matières prioritaires et ses disponibilités, "
            "en présentiel ou en visio légère pensée pour les connexions mobiles. Après chaque séance, un compte rendu "
            "simple dans le carnet de liaison permet aux parents et aux coordinateurs de suivre les progrès semaine après semaine."
        ),
    )
    about_image = models.CharField('Photo Présentation (URL ou /images/...)', max_length=500, default='/images/collaborative-learning.jpg')
    about_badge_image = models.CharField(
        'Étiquette sur photo Présentation',
        max_length=140,
        default='Ngazidja • Ndzuwani • Mwali • Diaspora',
    )
    about_caption = models.CharField(
        'Légende photo Présentation',
        max_length=260,
        default='Des binômes vérifiés et accompagnés pour donner à chaque élève les mêmes chances de réussite.',
    )

    # 3. Message du directeur
    director_name = models.CharField('Nom du directeur', max_length=120, default='Direction JeMentore')
    director_role = models.CharField(
        'Fonction du directeur',
        max_length=180,
        default='Directeur de la plateforme • Solidarité Éducative Comores',
    )
    director_photo = models.CharField(
        'Photo portrait du directeur (URL ou /images/...)',
        max_length=500,
        default='/images/mentors-community.jpg',
    )
    director_quote = models.CharField(
        'Citation forte du directeur',
        max_length=320,
        default="Aucun élève ne devrait être freiné dans sa réussite faute de moyens ou d'accompagnement.",
    )
    director_message = models.TextField(
        'Message complet du directeur',
        default=(
            "Nous avons créé JeMentore avec une conviction simple : la solidarité entre les générations, les "
            "enseignants sur place et la diaspora peut transformer durablement le parcours scolaire d'un enfant aux Comores.\n\n"
            "Chaque heure donnée par un bénévole, chaque compte rendu partagé avec les parents et chaque don affecté "
            "aux outils d'étude bâtissent un cadre exigeant, bienveillant et transparent au service de la jeunesse comorienne."
        ),
    )

    # 4. Appel à participer (bas de page d'accueil)
    cta_title = models.CharField(
        'Titre Appel à participer',
        max_length=240,
        default='Vous souhaitez participer au projet ou inscrire un enfant ?',
    )
    cta_subtitle = models.TextField(
        'Sous-titre Appel à participer',
        default=(
            "Que vous ayez 1 heure par semaine à offrir ou que votre enfant ait besoin d'aide pour réussir ses examens, "
            "rejoignez notre communauté solidaire."
        ),
    )

    # 5. Bannières & Liens globaux du site
    families_image = models.CharField('Photo Familles / Soutien', max_length=500, default='/images/online-tutoring.jpg')
    community_image = models.CharField('Photo Communauté (À propos)', max_length=500, default='/images/mentors-community.jpg')
    success_image = models.CharField('Photo Réussite (Programmes)', max_length=500, default='/images/student-success.jpg')
    donation_url = models.CharField('Lien cagnotte / don externe', max_length=500, blank=True, default='https://www.helloasso.com')
    facebook_url = models.CharField('Lien Facebook', max_length=500, blank=True)
    instagram_url = models.CharField('Lien Instagram', max_length=500, blank=True)
    tiktok_url = models.CharField('Lien TikTok', max_length=500, blank=True)
    youtube_url = models.CharField('Lien YouTube', max_length=500, blank=True)
    updated_at = models.DateTimeField('Dernière mise à jour', auto_now=True)

    class Meta:
        verbose_name = 'Configuration CMS du site'
        verbose_name_plural = 'Configuration CMS du site'

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return 'Configuration éditoriale & visuels JeMentore'


class BoardMember(models.Model):
    """Membre nommé dans la gouvernance pyramidale de l'association (International → Pays → Île → Village → Transversal)."""

    class GovernanceLevel(models.TextChoices):
        INTERNATIONAL = 'INTERNATIONAL', '1. Plateforme (International)'
        COUNTRY = 'COUNTRY', '2. Pays (National)'
        ISLAND = 'ISLAND', '3. Île'
        VILLAGE = 'VILLAGE', '4. Village / Localité'
        TRANSVERSAL = 'TRANSVERSAL', '5. Représentation transversale'

    class Position(models.TextChoices):
        PRESIDENT = 'PRESIDENT', 'Président(e) / Directeur(trice)'
        VICE_PRESIDENT = 'VICE_PRESIDENT', 'Vice-président(e)'
        INTERNATIONAL_COUNCIL = 'INTERNATIONAL_COUNCIL', 'Représentant(e) au Conseil international'
        NATIONAL_COORDINATOR = 'NATIONAL_COORDINATOR', 'Coordinateur(trice) national(e)'
        NATIONAL_COUNCIL = 'NATIONAL_COUNCIL', 'Membre du Conseil national'
        ISLAND_REPRESENTATIVE = 'ISLAND_REPRESENTATIVE', "Représentant(e) d'île"
        VILLAGE_REFERENT = 'VILLAGE_REFERENT', 'Référent(e) de village'
        DIASPORA_REPRESENTATIVE = 'DIASPORA_REPRESENTATIVE', 'Représentant(e) de la diaspora'
        TEACHER_REPRESENTATIVE = 'TEACHER_REPRESENTATIVE', 'Représentant(e) des enseignants'
        VOLUNTEER_REPRESENTATIVE = 'VOLUNTEER_REPRESENTATIVE', 'Représentant(e) des mentors bénévoles'
        SECRETARY = 'SECRETARY', 'Secrétaire général(e)'
        DEPUTY_SECRETARY = 'DEPUTY_SECRETARY', 'Secrétaire adjoint(e)'
        TREASURER = 'TREASURER', 'Trésorier(ère)'
        DEPUTY_TREASURER = 'DEPUTY_TREASURER', 'Trésorier(ère) adjoint(e)'
        BOARD_MEMBER = 'BOARD_MEMBER', 'Membre du bureau / Responsable de pôle'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='board_mandates',
        verbose_name='Membre inscrit associé',
    )
    display_name = models.CharField('Nom complet affiché', max_length=150, blank=True)
    governance_level = models.CharField(
        'Niveau dans la pyramide',
        max_length=20,
        choices=GovernanceLevel.choices,
        default=GovernanceLevel.INTERNATIONAL,
    )
    position = models.CharField(
        'Fonction au bureau',
        max_length=30,
        choices=Position.choices,
        default=Position.BOARD_MEMBER,
    )
    custom_title = models.CharField('Intitulé personnalisé (optionnel)', max_length=120, blank=True)
    country = models.CharField('Pays (ex: Comores, France)', max_length=80, blank=True, default='Comores')
    island = models.CharField('Île (Ngazidja, Ndzuwani, Mwali, Maore...)', max_length=80, blank=True)
    village = models.CharField('Village / Ville / Antenne', max_length=120, blank=True)
    transversal_college = models.CharField(
        'Collège transversal (Diaspora, Enseignants, Mentors)',
        max_length=80,
        blank=True,
    )
    pole = models.CharField('Pôle / Responsabilité', max_length=120, blank=True)
    mandate_period = models.CharField('Mandat (ex: 2026–2028)', max_length=50, blank=True, default='2026–2028')
    photo_url = models.CharField('Photo portrait (URL ou /images/...)', max_length=500, blank=True)
    bio = models.TextField('Présentation courte', blank=True)
    order = models.PositiveIntegerField("Ordre d'affichage", default=0)
    is_active = models.BooleanField('Affiché sur le site', default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Membre du Bureau'
        verbose_name_plural = 'Bureau de l’association'
        ordering = ['order', 'id']

    def save(self, *args, **kwargs):
        if self.user:
            if not self.display_name.strip():
                self.display_name = self.user.get_full_name() or self.user.username
            if not self.user.is_association_member:
                self.user.is_association_member = True
                self.user.save(update_fields=['is_association_member'])
        super().save(*args, **kwargs)

    def __str__(self):
        name = self.display_name or (self.user.get_full_name() if self.user else 'Membre')
        title = self.custom_title or self.get_position_display()
        return f"{name} — {title}"


class HeroSlide(models.Model):
    """Diapositive photo + texte du carrousel principal de la page d'accueil."""

    badge = models.CharField('Badge / Sur-titre', max_length=160, blank=True)
    title = models.CharField('Titre principal sur la photo', max_length=240)
    subtitle = models.TextField('Sous-titre / Description', blank=True)
    image_url = models.CharField('Photo (URL ou /images/...)', max_length=500)
    tag_left = models.CharField('Pastille gauche', max_length=140, blank=True)
    tag_right = models.CharField('Pastille droite', max_length=140, blank=True)
    order = models.PositiveIntegerField("Ordre d'affichage", default=0)
    is_active = models.BooleanField('Affichée sur l’accueil', default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Diapositive d'accueil"
        verbose_name_plural = "Diaporama d'accueil (Photos & Textes)"
        ordering = ['order', 'id']

    def __str__(self):
        return f"#{self.order} — {self.title[:60]}"


class EmailCampaign(models.Model):
    """Campagnes et modèles d'e-mails multi-catégories gérés depuis le CMS."""

    class Category(models.TextChoices):
        BIRTHDAY = 'BIRTHDAY', 'Anniversaire'
        EVENT = 'EVENT', 'Événement & Rencontre'
        NEWSLETTER = 'NEWSLETTER', 'Infolettre & Actualités'
        THANKS = 'THANKS', 'Remerciements & Mécénat'
        ONBOARDING = 'ONBOARDING', 'Bienvenue & Relance'
        VOLUNTEER_CALL = 'VOLUNTEER_CALL', 'Appel à bénévoles'
        PARTNER = 'PARTNER', 'Partenaires & Institutions'
        CUSTOM = 'CUSTOM', 'Communication libre'

    class Audience(models.TextChoices):
        ALL_ACTIVE = 'ALL_ACTIVE', 'Tous les utilisateurs actifs'
        VOLUNTEERS = 'VOLUNTEERS', 'Mentors bénévoles'
        PARENTS = 'PARENTS', 'Familles, Parents & Enseignants'
        MEMBERS = 'MEMBERS', 'Membres adhérents & Bureau'
        STAFF = 'STAFF', 'Équipe Coordination & Admin'
        CUSTOM = 'CUSTOM', 'Destinataires manuels uniquement'

    class Status(models.TextChoices):
        DRAFT = 'DRAFT', 'Brouillon'
        SENT = 'SENT', 'Envoyée'

    category = models.CharField(
        'Catégorie',
        max_length=30,
        choices=Category.choices,
        default=Category.EVENT,
    )
    audience = models.CharField(
        'Public cible',
        max_length=30,
        choices=Audience.choices,
        default=Audience.ALL_ACTIVE,
    )
    custom_emails = models.TextField(
        'Adresses e-mail complémentaires / spécifiques',
        blank=True,
        help_text='Séparez les adresses par une virgule ou un retour à la ligne.',
    )
    subject = models.CharField('Objet de l’e-mail', max_length=200)
    preheader = models.CharField('Texte d’aperçu (preheader)', max_length=200, blank=True)
    greeting = models.CharField(
        'Salutation',
        max_length=160,
        default='Bonjour {prenom},',
        help_text='Variables disponibles : {prenom}, {nom}, {nom_complet}.',
    )
    intro_body = models.TextField(
        'Message principal',
        help_text='Séparez les paragraphes par une ligne vide. Variables : {prenom}, {nom}, {nom_complet}.',
    )
    highlight_items = models.TextField(
        'Encadré informations clés (optionnel)',
        blank=True,
        help_text='Une ligne par information au format "Libellé : Valeur" (ex : Date : Samedi 28 décembre).',
    )
    cta_label = models.CharField('Texte du bouton (optionnel)', max_length=120, blank=True)
    cta_url = models.CharField('Lien du bouton (URL ou /route)', max_length=500, blank=True)
    outro_body = models.TextField('Conclusion (optionnel)', blank=True)
    signature = models.CharField('Signature', max_length=160, default="L'équipe JeMentore (jementore.fr)")
    status = models.CharField(
        'Statut',
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    sent_at = models.DateTimeField('Envoyée le', null=True, blank=True)
    sent_count = models.PositiveIntegerField('Destinataires notifiés', default=0)
    last_sent_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='sent_email_campaigns',
        verbose_name='Envoyée par',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Campagne E-mail CMS'
        verbose_name_plural = 'Campagnes & Modèles E-mails CMS'
        ordering = ['-updated_at', '-id']

    def __str__(self):
        return f"[{self.get_category_display()}] {self.subject}"

    @classmethod
    def resolve_recipients(cls, audience: str, custom_emails_raw: str = '') -> list[dict]:
        """Résout la liste dédupliquée des destinataires ({email, first_name, last_name})."""
        from django.contrib.auth import get_user_model

        User = get_user_model()
        recipients_by_email: dict[str, dict] = {}

        qs = User.objects.filter(is_active=True).exclude(email='')
        if audience == cls.Audience.VOLUNTEERS:
            qs = qs.filter(role='VOLUNTEER')
        elif audience == cls.Audience.PARENTS:
            qs = qs.filter(role__in=['PARENT', 'TEACHER'])
        elif audience == cls.Audience.MEMBERS:
            qs = qs.filter(is_association_member=True)
        elif audience == cls.Audience.STAFF:
            qs = qs.filter(role__in=['ADMIN', 'TECH', 'COORDINATOR', 'SAFEGUARDING_OFFICER', 'FINANCIAL_OFFICER'])
        elif audience == cls.Audience.CUSTOM:
            qs = User.objects.none()

        for u in qs.only('email', 'first_name', 'last_name'):
            email = (u.email or '').strip().lower()
            if '@' in email:
                recipients_by_email[email] = {
                    'email': email,
                    'first_name': u.first_name or '',
                    'last_name': u.last_name or '',
                }

        normalized_custom = (custom_emails_raw or '').replace(';', ',').replace('\n', ',')
        for part in normalized_custom.split(','):
            addr = part.strip().lower()
            if '@' in addr and '.' in addr.split('@')[-1] and addr not in recipients_by_email:
                recipients_by_email[addr] = {
                    'email': addr,
                    'first_name': '',
                    'last_name': '',
                }

        return list(recipients_by_email.values())


class AutomatedEmailRule(models.Model):
    """
    Règle d'envoi automatique optionnel (activable/désactivable à la demande)
    pour les anniversaires, Noël et fêtes calendaires ou religieuses (Ramadan, Pâques, Aïd...).
    """

    class TriggerType(models.TextChoices):
        BIRTHDAY = 'BIRTHDAY', 'Anniversaire du membre (date de naissance)'
        FIXED_DATE = 'FIXED_DATE', 'Date fixe annuelle (jour/mois)'
        CUSTOM_DATE = 'CUSTOM_DATE', 'Date variable / fête (jour/mois/année)'

    code = models.SlugField('Identifiant unique', max_length=60, unique=True)
    name = models.CharField('Nom de la règle', max_length=120)
    trigger_type = models.CharField(
        'Type de déclenchement',
        max_length=20,
        choices=TriggerType.choices,
        default=TriggerType.CUSTOM_DATE,
    )
    is_enabled = models.BooleanField(
        'Activé',
        default=False,
        help_text="Si décoché, aucun e-mail automatique n'est envoyé pour cette occasion.",
    )
    fixed_month = models.PositiveSmallIntegerField('Mois fixe (1-12)', null=True, blank=True)
    fixed_day = models.PositiveSmallIntegerField('Jour fixe (1-31)', null=True, blank=True)
    scheduled_date = models.DateField(
        'Date programmée (fêtes variables)',
        null=True,
        blank=True,
        help_text='Ex. début du Ramadan, Aïd el-Fitr, Aïd el-Adha, Pâques...',
    )
    category = models.CharField(
        'Catégorie',
        max_length=30,
        choices=EmailCampaign.Category.choices,
        default=EmailCampaign.Category.EVENT,
    )
    audience = models.CharField(
        'Public cible',
        max_length=30,
        choices=EmailCampaign.Audience.choices,
        default=EmailCampaign.Audience.ALL_ACTIVE,
    )
    subject = models.CharField('Objet de l’e-mail', max_length=200)
    preheader = models.CharField('Texte d’aperçu (preheader)', max_length=200, blank=True)
    greeting = models.CharField('Salutation', max_length=160, default='Bonjour {prenom},')
    intro_body = models.TextField('Message principal')
    highlight_items = models.TextField('Encadré informations clés (optionnel)', blank=True)
    cta_label = models.CharField('Texte du bouton (optionnel)', max_length=120, blank=True)
    cta_url = models.CharField('Lien du bouton (URL ou /route)', max_length=500, blank=True)
    outro_body = models.TextField('Conclusion (optionnel)', blank=True)
    signature = models.CharField('Signature', max_length=160, default="L'équipe JeMentore (jementore.fr)")
    last_sent_at = models.DateTimeField('Dernier envoi', null=True, blank=True)
    last_sent_count = models.PositiveIntegerField('Derniers destinataires notifiés', default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Règle d’e-mail automatique'
        verbose_name_plural = 'Règles d’e-mails automatiques'
        ordering = ['trigger_type', 'fixed_month', 'fixed_day', 'scheduled_date', 'name']

    def __str__(self):
        state = 'ON' if self.is_enabled else 'OFF'
        return f"[{state}] {self.name}"


class AutomatedEmailDispatchLog(models.Model):
    """Journal d'idempotence empêchant tout double envoi pour une même occasion et un même destinataire."""

    rule = models.ForeignKey(
        AutomatedEmailRule,
        on_delete=models.CASCADE,
        related_name='dispatch_logs',
    )
    recipient_email = models.EmailField('Destinataire')
    occurrence_key = models.CharField('Clé d’occurrence (ex: 2026 ou 2026-12-25)', max_length=32)
    sent_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Journal d’envoi automatique'
        verbose_name_plural = 'Journaux d’envois automatiques'
        constraints = [
            models.UniqueConstraint(
                fields=['rule', 'recipient_email', 'occurrence_key'],
                name='uniq_automated_email_occurrence',
            )
        ]

    def __str__(self):
        return f"{self.rule.code} -> {self.recipient_email} ({self.occurrence_key})"
