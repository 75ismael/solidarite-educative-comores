from django.conf import settings
from django.db import models


class AdminAuditLog(models.Model):
    """Journal persistant des actions d'administration système et plateforme."""

    class Status(models.TextChoices):
        OK = 'OK', 'Succès'
        ERROR = 'ERROR', 'Échec'

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='admin_audit_logs',
        verbose_name='Auteur',
    )
    actor_email = models.CharField('E-mail auteur', max_length=254, blank=True)
    action = models.CharField('Action', max_length=80)
    target = models.CharField('Cible', max_length=120)
    status = models.CharField('Statut', max_length=10, choices=Status.choices, default=Status.OK)
    details = models.TextField('Détails', blank=True)
    ip_address = models.CharField('Adresse IP', max_length=64, blank=True)
    created_at = models.DateTimeField('Date', auto_now_add=True)

    class Meta:
        verbose_name = 'Journal d\'audit admin'
        verbose_name_plural = 'Journaux d\'audit admin'
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.status}] {self.action} -> {self.target} ({self.actor_email or 'système'})"
