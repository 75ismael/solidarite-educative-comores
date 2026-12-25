"""
Notifications opérationnelles, contact public, dons, maintenance et alertes techniques.
"""
from __future__ import annotations

import logging

from ..config import (
    build_site_url,
    get_admin_recipient,
    get_contact_recipient,
    get_contact_sender,
    get_tech_recipient,
)
from ..dispatcher import notify_internal
from ..formatting import format_datetime
from ..transports.base import never_break
from ..transports.email import send_bcc_batch_email, send_templated_email
from ..transports.oci_ons import publish_oci_notification

logger = logging.getLogger('notifications')


@never_break
def send_contact_message_notification(contact_msg):
    """
    Notifie l'équipe Contact (Email + OCI ONS admin, Reply-To = visiteur) et envoie un accusé au visiteur.
    L'accusé ne répète PAS le message du visiteur.
    """
    contact_recipient = get_contact_recipient()

    admin_spec = dict(
        greeting="Nouveau message reçu depuis le formulaire de contact de jementore.fr :",
        details=[
            ("Nom", contact_msg.name),
            ("E-mail", contact_msg.email),
            ("Téléphone / WhatsApp", contact_msg.phone or 'Non renseigné'),
            ("Objet", contact_msg.subject),
            ("Date", format_datetime(contact_msg.created_at)),
        ],
        quote=("Message", contact_msg.message),
        outro=[f"Vous pouvez répondre directement à cet e-mail pour contacter {contact_msg.name}."],
        signature="JeMentore",
        footer="Notification interne du formulaire de contact.",
        preheader=f"Message de {contact_msg.name}.",
    )
    sent = notify_internal(
        'admin',
        subject=f"[JeMentore - Contact] {contact_msg.subject}",
        recipient_emails=[contact_recipient],
        spec=admin_spec,
        from_email=get_contact_sender(),
        reply_to=[contact_msg.email] if contact_msg.email else None,
    )

    if contact_msg.email:
        ack_spec = dict(
            greeting=f"Bonjour {contact_msg.name},",
            intro=[
                f"Nous vous confirmons la bonne réception de votre message concernant : « {contact_msg.subject} ».",
                f"Notre équipe va l'étudier avec attention et vous répondra depuis {contact_recipient} "
                f"sous 48 h ouvrées.",
            ],
            outro=["Bien cordialement,"],
            signature="L'équipe JeMentore (jementore.fr)",
            footer="Accusé de réception automatique, merci de ne pas répondre directement.",
            preheader="Nous avons bien reçu votre message.",
        )
        send_templated_email("[JeMentore] Nous avons bien reçu votre message", [contact_msg.email], ack_spec)
    return sent


@never_break
def send_donation_pledge_confirmation(donation):
    """Accusé de réception d'une promesse de don + notification à l'admin (Email + OCI ONS)."""
    contact_email = get_contact_recipient()
    sent = 0
    if donation.donor_email:
        spec = dict(
            greeting=f"Bonjour {donation.donor_name},",
            intro=[
                "Nous vous remercions chaleureusement pour votre promesse de soutien en faveur des élèves "
                "accompagnés par JeMentore.",
                "Récapitulatif :",
            ],
            details=[
                ("Montant / nature", f"{donation.amount} {donation.currency}"),
                ("Affectation souhaitée", donation.allocation),
            ],
            outro=[
                f"Notre équipe va vous recontacter très prochainement depuis {contact_email} avec les "
                f"modalités pratiques."
            ],
            signature="Avec toute notre gratitude, l'équipe JeMentore",
            footer="E-mail automatique, merci de ne pas répondre directement.",
            preheader="Merci pour votre promesse de don.",
        )
        sent = send_templated_email("[JeMentore] Merci pour votre promesse de don", [donation.donor_email], spec)

    admin_spec = dict(
        greeting="Nouvelle promesse de don reçue :",
        details=[
            ("Donateur", f"{donation.donor_name} ({donation.donor_email or 'e-mail non fourni'})"),
            ("Montant", f"{donation.amount} {donation.currency}"),
            ("Affectation", donation.allocation),
            ("Notes", donation.notes or 'Aucune'),
        ],
        footer="Notification interne.",
    )
    notify_internal(
        'admin',
        subject=f"[JeMentore - Admin / Don] Promesse de {donation.donor_name} ({donation.amount} {donation.currency})",
        recipient_emails=[get_admin_recipient()],
        spec=admin_spec,
        from_email=get_contact_sender(),
        reply_to=[donation.donor_email] if donation.donor_email else None,
    )
    return sent


@never_break
def send_tech_alert(title: str, details: str):
    """Alerte dédiée à l'équipe technique (EMAIL_TO_TECH + OCI ONS topic 'tech')."""
    spec = dict(
        greeting="Alerte technique de la plateforme jementore.fr :",
        quote=("Détails", details),
        signature="JeMentore — Technique",
        footer="Notification interne.",
    )
    return notify_internal(
        'tech',
        subject=f"[JeMentore - Technique] {title}",
        recipient_emails=[get_tech_recipient()],
        spec=spec,
    )


@never_break
def send_maintenance_status_notification(
    maintenance_mode: bool,
    message: str = '',
    estimated_duration: str = '',
) -> int:
    """
    Informe les utilisateurs actifs (en BCC par lots) de la mise en maintenance
    ou de la remise en ligne de la plateforme, et publie un événement OCI ONS technique.
    """
    from django.contrib.auth import get_user_model

    User = get_user_model()
    raw_emails = (
        User.objects.filter(is_active=True)
        .exclude(email='')
        .values_list('email', flat=True)
    )
    recipients = sorted({e.strip().lower() for e in raw_emails if e and '@' in e})

    if maintenance_mode:
        subject = "[JeMentore] Maintenance programmée en cours"
        details = []
        if estimated_duration:
            details.append(("Durée estimée", estimated_duration))
        spec = dict(
            greeting="Bonjour,",
            intro=[
                "La plateforme JeMentore est temporairement placée en mode maintenance afin d'effectuer une mise à jour technique.",
                message or "Nos équipes finalisent l'intervention dans les meilleurs délais.",
            ],
            details=details,
            outro=[
                "Vos données, dossiers et séances planifiées restent intégralement préservés.",
                "Merci pour votre patience et votre confiance.",
            ],
            signature="L'équipe JeMentore (jementore.fr)",
            footer="E-mail d'information envoyé aux membres JeMentore.",
            preheader="Maintenance temporaire de la plateforme JeMentore.",
        )
    else:
        subject = "[JeMentore] Maintenance achevée — Plateforme de nouveau en ligne"
        spec = dict(
            greeting="Bonjour,",
            intro=[
                "La maintenance technique de la plateforme JeMentore est désormais achevée.",
                "Tous les services sont de nouveau pleinement accessibles.",
            ],
            cta=("Accéder à JeMentore", build_site_url('/')),
            outro=["Merci pour votre patience. À très bientôt sur la plateforme !"],
            signature="L'équipe JeMentore (jementore.fr)",
            footer="E-mail d'information envoyé aux membres JeMentore.",
            preheader="La plateforme JeMentore est de nouveau en ligne.",
        )

    notified = send_bcc_batch_email(subject, recipients, spec, batch_size=50) if recipients else 0

    publish_oci_notification(
        'tech',
        subject,
        (
            f"Statut maintenance : {'ACTIVÉE' if maintenance_mode else 'DÉSACTIVÉE'}\n"
            f"Destinataires e-mail notifiés : {notified}\n"
            f"Durée estimée : {estimated_duration or 'Non précisée'}\n"
            f"Message : {message or 'Aucun'}"
        ),
    )

    logger.info("Notification maintenance (%s) envoyée à %d utilisateur(s).", maintenance_mode, notified)
    return notified
