"""
Notifications liées au bénévolat (validation de profil, candidatures, missions publiques).
"""
from __future__ import annotations

from ..config import build_site_url, get_contact_sender, get_coordination_recipient
from ..dispatcher import notify_internal
from ..formatting import format_mission_zone
from ..transports.base import never_break
from ..transports.email import send_templated_email


@never_break
def send_volunteer_verified_notification(volunteer_profile):
    """Activation du profil bénévole."""
    user = volunteer_profile.user
    if not user.email:
        return 0

    spec = dict(
        greeting=f"Bonjour {user.first_name or user.username},",
        intro=[
            "Félicitations ! Votre profil de bénévole accompagnateur a été vérifié et validé par notre équipe "
            "de coordination.",
            "Vous êtes désormais éligible pour être mis en relation avec des élèves selon vos matières de "
            "prédilection et vos disponibilités.",
            "Prochaines étapes :\n"
            "1. Dès qu'un besoin correspond à votre profil, vous recevrez une notification de binôme.\n"
            f"2. Vous pouvez aussi consulter les missions ouvertes : {build_site_url('/missions')}",
        ],
        cta=("Accéder à mon espace bénévole", build_site_url('/dashboard')),
        outro=["Bienvenue dans l'équipe !"],
        signature="La Coordination des Bénévoles — JeMentore",
        preheader="Votre candidature bénévole a été validée.",
    )
    return send_templated_email("[JeMentore] Votre candidature bénévole a été validée !", [user.email], spec)


@never_break
def send_mission_application_confirmation(application):
    """Confirmation au bénévole qui postule + alerte coordination / porteur (Email + OCI ONS)."""
    volunteer = application.volunteer
    mission = application.mission
    volunteer_name = volunteer.get_full_name() or volunteer.username
    subject_name = mission.subject.name if mission.subject else 'Accompagnement scolaire'

    sent = 0
    if volunteer and volunteer.email:
        spec = dict(
            greeting=f"Bonjour {volunteer_name},",
            intro=["Nous vous confirmons que votre candidature à la mission suivante a bien été enregistrée :"],
            details=[
                ("Mission", mission.title),
                ("Matière", subject_name),
                ("Zone", format_mission_zone(mission)),
                ("Format", mission.get_format_display()),
                ("Engagement", mission.expected_commitment),
            ],
            cta=("Suivre mes candidatures", build_site_url('/dashboard')),
            outro=[
                "Votre message de motivation a été transmis à notre coordination pédagogique et au référent "
                "de la mission.",
                "Merci pour votre engagement !",
            ],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader=f"Candidature enregistrée : {mission.title}",
        )
        sent = send_templated_email(
            f"[JeMentore] Candidature enregistrée : {mission.title}",
            [volunteer.email],
            spec,
        )

    coord_recipients = {get_coordination_recipient()}
    if getattr(mission, 'contact_email', None):
        coord_recipients.add(mission.contact_email)

    coord_spec = dict(
        greeting=f"Nouvelle candidature reçue pour la mission « {mission.title} » :",
        details=[
            ("Bénévole", f"{volunteer_name} ({volunteer.email})"),
            ("Téléphone", getattr(volunteer, 'phone', '') or 'Non renseigné'),
        ],
        quote=("Motivation / disponibilités", application.motivation),
        cta=("Gérer les candidatures", build_site_url('/dashboard')),
        footer="Notification interne.",
    )
    notify_internal(
        'coordination',
        subject=f"[JeMentore - Coordination] Postulation : {volunteer_name} -> {mission.title}",
        recipient_emails=list(coord_recipients),
        spec=coord_spec,
        from_email=get_contact_sender(),
        reply_to=[volunteer.email] if volunteer and volunteer.email else None,
    )
    return sent


@never_break
def send_public_mission_confirmation(mission):
    """Confirmation d'enregistrement/publication d'une mission + alerte à la coordination (Email + OCI ONS)."""
    recipient = getattr(mission, 'contact_email', '') or (mission.creator.email if mission.creator else '')
    is_pending = getattr(mission, 'status', '') == 'PENDING'
    sent = 0
    if recipient:
        intro_text = (
            f"Votre mission « {mission.title} » a bien été enregistrée et transmise à notre équipe de coordination pour validation avant mise en ligne."
            if is_pending
            else f"Votre mission « {mission.title} » a bien été enregistrée et publiée sur JeMentore."
        )
        cta_pair = (
            ("Découvrir les missions JeMentore", build_site_url("/missions"))
            if is_pending
            else ("Consulter l'annonce en ligne", build_site_url(f"/missions/{mission.id}"))
        )
        outro_text = (
            "Vous recevrez une confirmation dès sa mise en ligne, puis une notification lorsqu'un bénévole postulera."
            if is_pending
            else "Vous recevrez une notification dès qu'un bénévole postulera."
        )
        subject_line = (
            f"[JeMentore] Mission enregistrée (en attente de validation) : {mission.title}"
            if is_pending
            else f"[JeMentore] Votre appel à bénévoles est publié : {mission.title}"
        )
        spec = dict(
            greeting=f"Bonjour {mission.published_by},",
            intro=[intro_text],
            details=[
                ("Établissement / porteur", mission.organization_name),
                ("Matière", mission.subject.name if mission.subject else 'Général'),
                ("Niveau", mission.school_level),
                ("Zone", format_mission_zone(mission)),
            ],
            cta=cta_pair,
            outro=[outro_text],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader=f"Mission enregistrée : {mission.title}",
        )
        sent = send_templated_email(subject_line, [recipient], spec)

    coord_subject = (
        f"[JeMentore - Modération] Nouvelle mission à valider : {mission.title}"
        if is_pending
        else f"[JeMentore - Coordination] Nouvelle mission publiée : {mission.title}"
    )
    coord_spec = dict(
        greeting=(
            f"Nouvelle mission en attente de validation soumise par {mission.published_by} ({mission.organization_name}) :"
            if is_pending
            else f"Nouvelle mission publiée par {mission.published_by} ({mission.organization_name}) :"
        ),
        cta=("Modérer / voir la mission", build_site_url(f"/missions/{mission.id}")),
        footer="Notification interne.",
    )
    notify_internal(
        'coordination',
        subject=coord_subject,
        recipient_emails=[get_coordination_recipient()],
        spec=coord_spec,
        reply_to=[recipient] if recipient else None,
    )
    return sent
