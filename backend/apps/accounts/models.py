import uuid
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone
from .avatars import resolve_default_avatar

class User(AbstractUser):
    class Role(models.TextChoices):
        VISITOR = 'VISITOR', 'Visiteur'
        PARENT = 'PARENT', 'Parent / Représentant légal'
        TEACHER = 'TEACHER', 'Enseignant / Référent scolaire'
        STUDENT = 'STUDENT', 'Élève'
        VOLUNTEER = 'VOLUNTEER', 'Bénévole / Mentor'
        COORDINATOR = 'COORDINATOR', 'Coordinateur'
        CITY_MANAGER = 'CITY_MANAGER', 'Responsable de bureau municipal'
        ISLAND_MANAGER = 'ISLAND_MANAGER', 'Responsable de bureau insulaire'
        SAFEGUARDING_OFFICER = 'SAFEGUARDING_OFFICER', 'Responsable protection des mineurs'
        FINANCIAL_OFFICER = 'FINANCIAL_OFFICER', 'Responsable financier'
        TECH = 'TECH', 'Équipe Technique'
        ADMIN = 'ADMIN', 'Administrateur national'

    class Island(models.TextChoices):
        NGAZIDJA = 'NGAZIDJA', 'Grande Comore (Ngazidja)'
        NDZUWANI = 'NDZUWANI', 'Anjouan (Ndzuwani)'
        MWALI = 'MWALI', 'Mohéli (Mwali)'
        FRANCE = 'FRANCE', 'France / Diaspora'
        AUTRE = 'AUTRE', 'Autre'

    class Gender(models.TextChoices):
        UNSPECIFIED = 'UNSPECIFIED', 'Non précisé'
        FEMALE = 'FEMALE', 'Femme'
        MALE = 'MALE', 'Homme'

    email = models.EmailField('Adresse e-mail', unique=True)
    role = models.CharField(
        'Rôle',
        max_length=30,
        choices=Role.choices,
        default=Role.PARENT
    )
    phone = models.CharField('Téléphone', max_length=30, blank=True)
    island = models.CharField(
        'Île / Localisation (résidence actuelle)',
        max_length=20,
        choices=Island.choices,
        default=Island.NGAZIDJA
    )
    city = models.CharField('Ville / Village (résidence actuelle)', max_length=100, blank=True)
    origin_city = models.ForeignKey(
        'territories.City',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='origin_users',
        verbose_name="Ville d'origine",
    )
    origin_verified = models.BooleanField("Ville d'origine vérifiée", default=False)
    current_city = models.ForeignKey(
        'territories.City',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='resident_users',
        verbose_name='Ville de résidence actuelle (référentiel)',
    )
    is_verified = models.BooleanField('Profil vérifié', default=False)
    email_verified = models.BooleanField('E-mail confirmé', default=False)
    is_association_member = models.BooleanField("Membre adhérent de l'association", default=False)
    can_register_families = models.BooleanField(
        'Autorisé à inscrire familles & élèves (guichet)',
        default=False,
    )
    created_by = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_accounts',
        verbose_name='Créé par (opérateur)',
    )
    safeguarding_signed = models.BooleanField(
        'Charte de protection des mineurs signée',
        default=False
    )
    avatar = models.ImageField('Photo de profil', upload_to='avatars/', blank=True, null=True)
    avatar_url = models.CharField('Photo de profil (URL externe)', max_length=500, blank=True)
    gender = models.CharField(
        'Genre / Civilité',
        max_length=20,
        choices=Gender.choices,
        default=Gender.UNSPECIFIED,
    )
    birth_date = models.DateField('Date de naissance', null=True, blank=True)
    bio = models.TextField('Biographie / Présentation', blank=True)

    @property
    def origin_island(self):
        return self.origin_city.island if self.origin_city_id else None

    @property
    def effective_avatar(self) -> str:
        if self.avatar:
            try:
                return self.avatar.url
            except Exception:
                pass
        custom = (self.avatar_url or '').strip()
        if custom:
            return custom
        return resolve_default_avatar(self.gender, self.first_name)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']

    class Meta:
        verbose_name = 'Utilisateur'
        verbose_name_plural = 'Utilisateurs'
        ordering = ['-date_joined']

    def save(self, *args, **kwargs):
        if not self.pk and self.is_superuser:
            if self.role == self.Role.PARENT:
                self.role = self.Role.ADMIN
            self.email_verified = True
        super().save(*args, **kwargs)

    def __str__(self):
        full_name = self.get_full_name()
        return f"{full_name or self.username} ({self.get_role_display()})"


class EmailConfirmationToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='email_tokens')
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    device_id = models.CharField('Identifiant appareil initial', max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField('Date d\'expiration')
    used_at = models.DateTimeField('Utilisé le', null=True, blank=True)

    class Meta:
        verbose_name = 'Jeton de confirmation e-mail'
        verbose_name_plural = 'Jetons de confirmation e-mail'
        ordering = ['-created_at']

    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()


class TrustedDevice(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='trusted_devices')
    device_id = models.CharField('Identifiant appareil', max_length=120)
    user_agent = models.CharField('Navigateur / Appareil', max_length=255, blank=True)
    ip_address = models.CharField('Adresse IP', max_length=64, blank=True)
    last_used_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = 'Appareil de confiance'
        verbose_name_plural = 'Appareils de confiance'
        unique_together = ('user', 'device_id')


class LoginOTP(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='login_otps')
    challenge_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    code = models.CharField('Code OTP', max_length=10)
    device_id = models.CharField('Identifiant appareil', max_length=120)
    attempts = models.PositiveIntegerField('Tentatives', default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField('Expire le')
    used_at = models.DateTimeField('Validé le', null=True, blank=True)

    class Meta:
        verbose_name = 'Code OTP de connexion'
        verbose_name_plural = 'Codes OTP de connexion'
        ordering = ['-created_at']

    def is_valid(self) -> bool:
        return self.used_at is None and self.attempts < 5 and self.expires_at > timezone.now()


class PasswordResetToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_reset_tokens')
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField('Expire le')
    used_at = models.DateTimeField('Utilisé le', null=True, blank=True)

    class Meta:
        verbose_name = 'Jeton de réinitialisation mot de passe'
        verbose_name_plural = 'Jetons de réinitialisation mot de passe'
        ordering = ['-created_at']

    def is_valid(self) -> bool:
        return self.used_at is None and self.expires_at > timezone.now()


class ContactChangeRequest(models.Model):
    class Field(models.TextChoices):
        EMAIL = 'EMAIL', 'Adresse e-mail'
        PHONE = 'PHONE', 'Numéro de téléphone'

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='contact_change_requests')
    field = models.CharField('Champ modifié', max_length=10, choices=Field.choices)
    new_value = models.CharField('Nouvelle valeur demandée', max_length=255)
    code = models.CharField('Code de vérification', max_length=10)
    challenge_token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    attempts = models.PositiveIntegerField('Tentatives', default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField('Expire le')
    verified_at = models.DateTimeField('Validé le', null=True, blank=True)

    class Meta:
        verbose_name = 'Demande de modification de coordonnées'
        verbose_name_plural = 'Demandes de modification de coordonnées'
        ordering = ['-created_at']

    def is_valid(self) -> bool:
        return self.verified_at is None and self.attempts < 5 and self.expires_at > timezone.now()

    def __str__(self):
        return f"{self.user.email} — {self.get_field_display()} -> {self.new_value}"
