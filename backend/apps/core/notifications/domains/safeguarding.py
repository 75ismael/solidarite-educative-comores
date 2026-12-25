"""
Notifications confidentielles de protection des mineurs (Safeguarding).
"""
from __future__ import annotations

from ..config import build_site_url, get_safeguarding_recipient
from ..dispatcher import notify_internal
from ..formatting import format_datetime
from ..transports.base import never_break


@never_break
def send_safeguarding_alert_notification(report):
    """Alerte confidentielle prioritaire au Référent Protection des Mineurs (Email + OCI ONS)."""
    officer_email = get_safeguarding_recipient()
    spec = dict(
        greeting="ALERTE DE PROTECTION DES MINEURS",
        intro=["Un nouveau signalement sensible vient d'être déposé sur le canal confidentiel sécurisé."],
        details=[
            ("Numéro de dossier", report.report_number),
            ("Niveau d'urgence", getattr(report, 'urgency', None) or 'ÉLEVÉ'),
            ("Date de transmission", format_datetime(report.created_at)),
            ("Type de fait", getattr(report, 'category', None) or 'Signalement de sauvegarde'),
        ],
        cta=("Accéder au dossier sécurisé", build_site_url('/dashboard')),
        outro=["Ce message est strictement confidentiel."],
        signature="Cellule de Protection des Mineurs — JeMentore",
        footer="Message confidentiel — ne pas transférer.",
        preheader="Nouveau signalement confidentiel.",
    )
    return notify_internal(
        'safeguarding',
        subject=f"[CONFIDENTIEL - Protection] Signalement {report.report_number}",
        recipient_emails=[officer_email],
        spec=spec,
    )
