import uuid
from django.db import models
from django.conf import settings
from .normalization import (
    build_student_dedup_key,
    default_school_year,
    normalize_phone,
    normalize_school_year,
)

class Subject(models.Model):
    name = models.CharField('Matière', max_length=100, unique=True)
    category = models.CharField('Catégorie', max_length=100, default='Général')
    is_active = models.BooleanField('Actif', default=True)

    class Meta:
        verbose_name = 'Matière'
        verbose_name_plural = 'Matières'
        ordering = ['name']

    def __str__(self):
        return self.name

class Student(models.Model):
    class SchoolLevel(models.TextChoices):
        PRIMAIRE = 'PRIMAIRE', 'Primaire'
        COLLEGE = 'COLLEGE', 'Collège'
        LYCEE = 'LYCEE', 'Lycée'

    class Island(models.TextChoices):
        NGAZIDJA = 'NGAZIDJA', 'Grande Comore (Ngazidja)'
        NDZUWANI = 'NDZUWANI', 'Anjouan (Ndzuwani)'
        MWALI = 'MWALI', 'Mohéli (Mwali)'

    class RegistrationStatus(models.TextChoices):
        PENDING = 'PENDING', 'En attente de validation'
        VALIDATED = 'VALIDATED', 'Validé'
        REJECTED = 'REJECTED', 'Rejeté'

    # Identifiant de dossier interne généré automatiquement (ELV-XXXXXX)
    anonymous_code = models.CharField('Identifiant élève', max_length=30, unique=True, editable=False)
    first_name = models.CharField('Prénom de l\'élève', max_length=100)
    last_name = models.CharField('Nom de l\'élève', max_length=100)
    birth_year = models.PositiveIntegerField('Année de naissance', null=True, blank=True)
    school_level = models.CharField('Niveau scolaire', max_length=20, choices=SchoolLevel.choices)
    grade = models.CharField('Classe (ex: CM2, 3ème, 1ère)', max_length=50)
    island = models.CharField('Île (résidence actuelle)', max_length=20, choices=Island.choices, default=Island.NGAZIDJA)
    city = models.CharField('Ville / Village (résidence actuelle)', max_length=100)
    origin_city = models.ForeignKey(
        'territories.City',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='origin_students',
        verbose_name="Ville d'origine",
    )
    origin_verified = models.BooleanField("Ville d'origine vérifiée", default=False, db_index=True)
    origin_verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verified_student_origins',
        verbose_name="Origine vérifiée par",
    )
    origin_verified_at = models.DateTimeField("Date de vérification d'origine", null=True, blank=True)
    current_city = models.ForeignKey(
        'territories.City',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='resident_students',
        verbose_name='Ville de résidence actuelle (référentiel)',
    )
    registration_status = models.CharField(
        'Statut du dossier',
        max_length=20,
        choices=RegistrationStatus.choices,
        default=RegistrationStatus.PENDING,
        db_index=True,
    )
    validated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='validated_students',
        verbose_name='Validé par',
    )
    validated_at = models.DateTimeField('Date de validation', null=True, blank=True)
    student_user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='student_profile',
        verbose_name='Compte élève associé',
    )
    school_name = models.CharField('Établissement scolaire', max_length=150, blank=True)
    school_year = models.CharField(
        'Année scolaire',
        max_length=20,
        default=default_school_year,
        db_index=True,
    )
    contact_phone_normalized = models.CharField(
        'Téléphone famille normalisé',
        max_length=32,
        blank=True,
        db_index=True,
    )
    dedup_key = models.CharField(
        'Clé de dédoublonnage',
        max_length=255,
        blank=True,
        db_index=True,
    )
    parent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='students',
        verbose_name='Parent ou Représentant légal'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_students',
        verbose_name='Créé par (opérateur)',
    )
    parental_consent_granted = models.BooleanField('Autorisation parentale accordée', default=False)
    consent_date = models.DateTimeField('Date du consentement', auto_now_add=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Élève'
        verbose_name_plural = 'Élèves'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.anonymous_code:
            # Générer un code lisible type ELV-XXXX
            short_id = uuid.uuid4().hex[:6].upper()
            self.anonymous_code = f"ELV-{short_id}"
        self.school_year = normalize_school_year(self.school_year)
        if not self.contact_phone_normalized and self.parent_id:
            self.contact_phone_normalized = normalize_phone(getattr(self.parent, 'phone', ''))
        if self.contact_phone_normalized:
            self.dedup_key = build_student_dedup_key(
                self.contact_phone_normalized,
                self.first_name,
                self.last_name,
                self.school_year,
            )
        super().save(*args, **kwargs)

    @property
    def origin_island(self):
        return self.origin_city.island if self.origin_city_id else None

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    def __str__(self):
        return f"{self.full_name} ({self.anonymous_code} - {self.grade} - {self.get_island_display()})"

class SupportRequest(models.Model):
    class Urgency(models.TextChoices):
        LOW = 'LOW', 'Faible / Soutien continu'
        MEDIUM = 'MEDIUM', 'Moyenne / Lacunes constatées'
        HIGH = 'HIGH', 'Élevée / Difficultés majeures'
        EXAM = 'EXAM', 'Urgence Examen (Brevet, Baccalauréat)'

    class Format(models.TextChoices):
        REMOTE = 'REMOTE', 'À distance (en ligne)'
        IN_PERSON = 'IN_PERSON', 'En présentiel'
        EITHER = 'EITHER', 'Au choix (présentiel ou distance)'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'En attente d\'évaluation'
        VALIDATED = 'VALIDATED', 'Validée par la coordination'
        IN_MATCHING = 'IN_MATCHING', 'Recherche de bénévole en cours'
        MATCHED = 'MATCHED', 'Bénévole attribué'
        REASSIGNMENT_REQUESTED = 'REASSIGNMENT_REQUESTED', 'Changement de tuteur demandé'
        CLOSED = 'CLOSED', 'Clôturée'
        REJECTED = 'REJECTED', 'Rejetée'

    class IntakeChannel(models.TextChoices):
        ONLINE = 'ONLINE', 'En ligne (parent)'
        OFFICE = 'OFFICE', 'Bureau / Guichet'
        PHONE = 'PHONE', 'Téléphone'
        IMPORT = 'IMPORT', 'Import massif'

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='requests', verbose_name='Élève')
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='submitted_requests',
        verbose_name='Demandeur'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_support_requests',
        verbose_name='Saisi par (opérateur)',
    )
    intake_channel = models.CharField(
        'Canal d\'inscription',
        max_length=20,
        choices=IntakeChannel.choices,
        default=IntakeChannel.ONLINE,
    )
    subjects = models.ManyToManyField(Subject, verbose_name='Matières concernées')
    difficulties_description = models.TextField('Difficultés observées')
    pedagogical_goals = models.TextField('Objectifs d\'accompagnement visés', blank=True)
    format_preference = models.CharField('Format souhaité', max_length=20, choices=Format.choices, default=Format.EITHER)
    availabilities = models.CharField('Disponibilités hebdomadaires', max_length=255, blank=True)
    urgency = models.CharField('Niveau d\'urgence', max_length=20, choices=Urgency.choices, default=Urgency.MEDIUM)
    status = models.CharField('Statut de la demande', max_length=30, choices=Status.choices, default=Status.PENDING)
    coordinator_notes = models.TextField('Notes internes du coordinateur', blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Demande de soutien'
        verbose_name_plural = 'Demandes de soutien'
        ordering = ['-created_at']

    def __str__(self):
        return f"Demande {self.student.anonymous_code} - {self.get_status_display()}"

class LearningObjective(models.Model):
    class Status(models.TextChoices):
        NOT_STARTED = 'NOT_STARTED', 'Non commencé'
        IN_PROGRESS = 'IN_PROGRESS', 'En cours'
        ACHIEVED = 'ACHIEVED', 'Atteint avec succès'

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='learning_objectives')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE)
    description = models.CharField('Objectif pédagogique', max_length=255)
    status = models.CharField('Statut', max_length=20, choices=Status.choices, default=Status.NOT_STARTED)
    target_date = models.DateField('Échéance visée', null=True, blank=True)
    evaluation_notes = models.TextField('Bilan / Évaluation', blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Objectif pédagogique'
        verbose_name_plural = 'Objectifs pédagogiques'
        ordering = ['id']

    def __str__(self):
        return f"{self.student.anonymous_code} : {self.description} ({self.get_status_display()})"
