from django.db import models
from django.db.models import Q
from django.utils import timezone


class AnnouncementPopup(models.Model):
    """Pop-up d'annonce ou d'information administrable depuis Django Admin."""

    class TargetAudience(models.TextChoices):
        ALL = 'all', 'Tous les visiteurs et membres'
        VISITORS = 'visitors', 'Visiteurs non connectés'
        STUDENTS = 'students', 'Élèves & Familles'
        MENTORS = 'mentors', 'Mentors bénévoles'

    class Frequency(models.TextChoices):
        ONCE = 'once', 'Une seule fois (persisté)'
        SESSION = 'session', 'Une fois par session'
        ALWAYS = 'always', 'À chaque visite'

    title = models.CharField('Titre', max_length=180)
    message = models.TextField('Message')
    cta_label = models.CharField("Texte du bouton d'action (optionnel)", max_length=100, blank=True)
    cta_url = models.CharField("Lien du bouton (URL ou /route)", max_length=500, blank=True)
    is_active = models.BooleanField('Actif', default=False)
    start_at = models.DateTimeField('Début d’affichage', null=True, blank=True)
    end_at = models.DateTimeField('Fin d’affichage', null=True, blank=True)
    target_audience = models.CharField(
        'Public cible',
        max_length=20,
        choices=TargetAudience.choices,
        default=TargetAudience.ALL,
    )
    frequency = models.CharField(
        'Fréquence d’affichage',
        max_length=20,
        choices=Frequency.choices,
        default=Frequency.ONCE,
    )
    priority = models.IntegerField(
        'Priorité',
        default=0,
        help_text="Plus le nombre est élevé, plus ce pop-up est affiché en priorité.",
    )
    updated_at = models.DateTimeField('Dernière mise à jour', auto_now=True)

    class Meta:
        verbose_name = 'Pop-up d’annonce'
        verbose_name_plural = 'Pop-ups d’annonce'
        ordering = ['-priority', '-updated_at', '-id']

    def __str__(self):
        state = 'Actif' if self.is_active else 'Inactif'
        return f"[{state}] {self.title} ({self.get_target_audience_display()})"

    @classmethod
    def resolve_audiences_for_user(cls, user) -> list[str]:
        if not user or not getattr(user, 'is_authenticated', False):
            return [cls.TargetAudience.ALL, cls.TargetAudience.VISITORS]
        role = getattr(user, 'role', '')
        if role == 'VOLUNTEER':
            return [cls.TargetAudience.ALL, cls.TargetAudience.MENTORS]
        if role in ('PARENT', 'TEACHER'):
            return [cls.TargetAudience.ALL, cls.TargetAudience.STUDENTS]
        if role == 'VISITOR':
            return [cls.TargetAudience.ALL, cls.TargetAudience.VISITORS]
        return [cls.TargetAudience.ALL]

    @classmethod
    def get_active_for_user(cls, user, now=None):
        current_time = now or timezone.now()
        audiences = cls.resolve_audiences_for_user(user)
        return (
            cls.objects.filter(
                is_active=True,
                target_audience__in=audiences,
            )
            .filter(Q(start_at__isnull=True) | Q(start_at__lte=current_time))
            .filter(Q(end_at__isnull=True) | Q(end_at__gte=current_time))
            .order_by('-priority', '-updated_at', '-id')
        )
