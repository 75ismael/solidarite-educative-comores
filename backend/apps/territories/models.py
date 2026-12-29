from __future__ import annotations

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q


class Island(models.Model):
    """Île des Comores (Ngazidja, Ndzuwani, Mwali)."""

    class Code(models.TextChoices):
        NGAZIDJA = 'NGAZIDJA', 'Ngazidja (Grande Comore)'
        NDZUWANI = 'NDZUWANI', 'Ndzuwani (Anjouan)'
        MWALI = 'MWALI', 'Mwali (Mohéli)'

    code = models.CharField('Code île', max_length=20, choices=Code.choices, unique=True)
    name = models.CharField("Nom de l'île", max_length=100, unique=True)
    is_active = models.BooleanField('Active', default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'islands'
        verbose_name = 'Île'
        verbose_name_plural = 'Îles'
        ordering = ['id']

    def __str__(self):
        return self.name


class City(models.Model):
    """Ville / Commune rattachée à une seule île des Comores."""

    island = models.ForeignKey(
        Island,
        on_delete=models.PROTECT,
        related_name='cities',
        verbose_name='Île',
    )
    name = models.CharField('Nom de la ville', max_length=120)
    normalized_name = models.CharField('Nom normalisé', max_length=120, db_index=True)
    is_active = models.BooleanField('Active', default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'cities'
        verbose_name = 'Ville'
        verbose_name_plural = 'Villes'
        ordering = ['island__id', 'name']
        constraints = [
            models.UniqueConstraint(
                fields=['island', 'normalized_name'],
                name='unique_city_per_island',
            ),
        ]
        indexes = [
            models.Index(fields=['island', 'is_active'], name='city_island_active_idx'),
        ]

    @staticmethod
    def normalize_city_name(raw_name: str) -> str:
        import unicodedata
        import re
        decomposed = unicodedata.normalize('NFKD', (raw_name or '').strip())
        stripped = ''.join(ch for ch in decomposed if not unicodedata.combining(ch))
        cleaned = re.sub(r'[^a-z0-9\s\'-]', ' ', stripped.lower())
        return ' '.join(cleaned.split())

    def save(self, *args, **kwargs):
        self.name = ' '.join((self.name or '').strip().split())
        self.normalized_name = self.normalize_city_name(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.island.code})"


class Office(models.Model):
    """
    Bureau territorial :
    - Bureau insulaire : rattaché à une île (`island` renseigné, `city` NULL).
    - Bureau municipal : rattaché à une ville (`city` renseigné, `island` NULL car dérivé de `city.island`).
    """

    class OfficeType(models.TextChoices):
        ISLAND = 'ISLAND', 'Bureau insulaire'
        MUNICIPAL = 'MUNICIPAL', 'Bureau municipal'

    name = models.CharField('Nom du bureau', max_length=160)
    code = models.CharField('Code du bureau', max_length=50, unique=True)
    office_type = models.CharField(
        'Type de bureau',
        max_length=20,
        choices=OfficeType.choices,
        db_index=True,
    )
    island = models.ForeignKey(
        Island,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='island_offices',
        verbose_name='Île (bureau insulaire uniquement)',
    )
    city = models.OneToOneField(
        City,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='municipal_office',
        verbose_name='Ville (bureau municipal uniquement)',
    )
    is_active = models.BooleanField('Bureau actif', default=True, db_index=True)
    email = models.EmailField('E-mail de contact', blank=True)
    phone = models.CharField('Téléphone / WhatsApp', max_length=40, blank=True)
    address = models.CharField('Adresse physique', max_length=255, blank=True)
    description = models.TextField('Présentation / Notes', blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_offices',
        verbose_name='Créé par',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'offices'
        verbose_name = 'Bureau territorial'
        verbose_name_plural = 'Bureaux territoriaux'
        ordering = ['office_type', 'name']
        constraints = [
            models.UniqueConstraint(
                fields=['island'],
                condition=Q(office_type='ISLAND'),
                name='unique_island_office_per_island',
            ),
        ]
        indexes = [
            models.Index(fields=['office_type', 'is_active'], name='office_type_active_idx'),
        ]

    @property
    def effective_island(self) -> Island | None:
        if self.city_id:
            return self.city.island
        return self.island

    def clean(self):
        super().clean()
        if self.office_type == self.OfficeType.ISLAND:
            if not self.island_id:
                raise ValidationError({'island': 'Un bureau insulaire doit être rattaché à une île.'})
            if self.city_id is not None:
                raise ValidationError({'city': 'Un bureau insulaire ne doit pas être rattaché à une ville unique.'})
        elif self.office_type == self.OfficeType.MUNICIPAL:
            if not self.city_id:
                raise ValidationError({'city': 'Un bureau municipal doit être rattaché à une ville.'})
            # Ne pas dupliquer `island` sur un bureau municipal : il est dérivé via `city.island`
            self.island = None

    def save(self, *args, **kwargs):
        if self.office_type == self.OfficeType.MUNICIPAL:
            self.island = None
        if not self.code:
            if self.office_type == self.OfficeType.ISLAND and self.island_id:
                self.code = f"BUR-{self.island.code}"
            elif self.office_type == self.OfficeType.MUNICIPAL and self.city_id:
                slug = (self.city.normalized_name or 'ville').upper().replace(' ', '-')[:25]
                self.code = f"BUR-{self.city.island.code}-{slug}"
        self.full_clean()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} ({self.get_office_type_display()})"


class OfficeUser(models.Model):
    """Association d'un responsable à un bureau territorial avec ses autorisations granulaires."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='office_assignments',
        verbose_name='Responsable',
    )
    office = models.ForeignKey(
        Office,
        on_delete=models.CASCADE,
        related_name='office_users',
        verbose_name='Bureau',
    )
    title = models.CharField('Fonction dans le bureau', max_length=120, blank=True)
    can_validate_registrations = models.BooleanField('Valider les inscriptions & dossiers', default=True)
    can_manage_municipal_offices = models.BooleanField('Gérer les bureaux municipaux de son île', default=False)
    can_assign_mentors = models.BooleanField('Affecter des mentors aux élèves', default=True)
    can_authorize_cross_territory = models.BooleanField(
        'Autoriser affectations intercommunales / interinsulaires',
        default=False,
    )
    can_view_reports = models.BooleanField('Consulter les statistiques et rapports', default=True)
    can_submit_reports = models.BooleanField('Transmettre des rapports au bureau supérieur', default=True)
    can_manage_staff = models.BooleanField('Gérer les responsables rattachés', default=False)
    is_active = models.BooleanField('Affectation active', default=True, db_index=True)
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_office_users',
        verbose_name='Affecté par',
    )
    assigned_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'office_users'
        verbose_name = 'Responsable de bureau'
        verbose_name_plural = 'Responsables de bureaux'
        ordering = ['office', '-assigned_at']
        constraints = [
            models.UniqueConstraint(fields=['user', 'office'], name='unique_user_per_office'),
        ]
        indexes = [
            models.Index(fields=['user', 'is_active'], name='office_user_active_idx'),
            models.Index(fields=['office', 'is_active'], name='office_member_active_idx'),
        ]

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.email} -> {self.office.name}"


class TerritorialReport(models.Model):
    """Rapport transmis par un bureau municipal vers le bureau insulaire (ou national)."""

    class Status(models.TextChoices):
        DRAFT = 'DRAFT', 'Brouillon'
        SUBMITTED = 'SUBMITTED', 'Transmis'
        ACKNOWLEDGED = 'ACKNOWLEDGED', 'Visé par le bureau insulaire'

    office = models.ForeignKey(
        Office,
        on_delete=models.CASCADE,
        related_name='sent_reports',
        verbose_name='Bureau émetteur',
    )
    recipient_office = models.ForeignKey(
        Office,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='received_reports',
        verbose_name='Bureau destinataire (insulaire)',
    )
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='submitted_territorial_reports',
        verbose_name='Rédigé par',
    )
    period_label = models.CharField('Période couverte', max_length=80)
    title = models.CharField('Objet du rapport', max_length=200)
    summary = models.TextField('Synthèse des activités')
    challenges = models.TextField('Difficultés et besoins identifiés', blank=True)
    recommendations = models.TextField('Propositions / Demandes au bureau insulaire', blank=True)
    metrics_snapshot = models.JSONField('Indicateurs au moment de la transmission', default=dict, blank=True)
    status = models.CharField('Statut', max_length=20, choices=Status.choices, default=Status.SUBMITTED)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_territorial_reports',
        verbose_name='Visé par',
    )
    review_notes = models.TextField('Observations du bureau insulaire', blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'territorial_reports'
        verbose_name = 'Rapport territorial'
        verbose_name_plural = 'Rapports territoriaux'
        ordering = ['-submitted_at']

    def __str__(self):
        return f"{self.office.name} — {self.period_label} ({self.get_status_display()})"
