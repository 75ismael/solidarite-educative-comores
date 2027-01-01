"""
Notifications liées aux comptes utilisateurs, à l'authentification et à la sécurité du profil.
"""
from __future__ import annotations

from urllib.parse import quote

from ..config import (
    build_site_url,
    get_admin_recipient,
    get_contact_recipient,
    get_coordination_recipient,
)
from ..dispatcher import notify_internal
from ..formatting import pluralize_fr
from ..transports.base import never_break
from ..transports.email import send_templated_email


@never_break
def send_registration_confirmation(
    user,
    token=None,
    expiry_hours=24,
    notify_admin=True,
    require_password_setup=False,
):
    """Confirmation d'inscription avec lien à durée configurable + alerte optionnelle à l'équipe."""
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    role = getattr(user, 'role', '')
    confirm_url = build_site_url(f"/confirmer-inscription?token={quote(str(token))}") if token else build_site_url('/login')
    duration_label = pluralize_fr(expiry_hours, 'heure')

    if role == 'VOLUNTEER':
        subject = "[JeMentore] Confirmez votre adresse e-mail (candidature bénévole)"
        spec = dict(
            greeting=f"Bonjour {full_name},",
            intro=[
                "Merci infiniment pour votre inscription en tant que mentor bénévole sur JeMentore !",
                f"Votre compte a bien été créé avec l'adresse : {user.email}",
                f"Confirmez votre adresse e-mail ci-dessous (lien valable {duration_label}) pour accéder à la configuration de votre profil mentor.",
            ],
            cta=("Confirmer mon e-mail et configurer mon profil", confirm_url),
            outro=[
                "Prochaines étapes de votre parcours :\n"
                "1. Confirmez votre adresse e-mail via le bouton ci-dessus.\n"
                "2. Configurez votre profil mentor (matières, disponibilités, localisation et charte éthique).\n"
                "3. Postulez directement aux missions ouvertes ou attendez la mise en relation avec un élève."
            ],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader="Confirmez votre adresse e-mail pour configurer votre profil mentor.",
        )
        if notify_admin:
            admin_spec = dict(
                greeting="Un nouveau bénévole vient de s'inscrire :",
                details=[
                    ("Nom", full_name),
                    ("E-mail", user.email),
                    ("Ville", f"{getattr(user, 'city', '') or 'Non précisée'} ({getattr(user, 'island', '')})"),
                ],
                cta=("Consulter le tableau de bord", build_site_url('/dashboard')),
                footer="Notification interne.",
            )
            notify_internal(
                'coordination',
                subject=f"[JeMentore - Coordination] Nouveau bénévole : {full_name}",
                recipient_emails=[get_coordination_recipient()],
                spec=admin_spec,
                reply_to=[user.email],
            )
    elif require_password_setup:
        is_student_account = role == 'STUDENT'
        if is_student_account:
            subject = "[JeMentore] Activez votre espace élève et définissez votre mot de passe"
            intro = [
                "Votre inscription au soutien scolaire gratuit JeMentore a bien été enregistrée !",
                f"Un espace élève en attente d'activation a été créé pour l'adresse : {user.email}",
                f"Cliquez sur le bouton ci-dessous pour confirmer votre adresse e-mail, définir votre mot de passe et accéder à votre espace élève (lien valable {duration_label}).",
            ]
            preheader = "Activez votre espace élève et choisissez votre mot de passe."
        else:
            subject = "[JeMentore] Activez votre espace famille et définissez votre mot de passe"
            intro = [
                "Votre demande de soutien scolaire a bien été enregistrée sur JeMentore !",
                f"Un espace famille en attente d'activation a été créé pour l'adresse : {user.email}",
                f"Cliquez sur le bouton ci-dessous pour confirmer votre adresse e-mail, définir votre mot de passe et accéder au suivi de votre dossier (lien valable {duration_label}).",
            ]
            preheader = "Activez votre espace famille et choisissez votre mot de passe."
        spec = dict(
            greeting=f"Bonjour {full_name},",
            intro=intro,
            cta=("Activer mon espace et définir mon mot de passe", confirm_url),
            outro=[
                "Si vous ne trouvez pas ce message plus tard, pensez à vérifier votre dossier Courrier indésirable / Spams.",
                "Bien cordialement,",
            ],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader=preheader,
        )
        if notify_admin:
            admin_spec = dict(
                greeting="Nouveau compte famille créé via demande de soutien :",
                details=[("Nom", full_name), ("Rôle", role), ("E-mail", user.email)],
                footer="Notification interne.",
            )
            notify_internal(
                'admin',
                subject=f"[JeMentore - Admin] Nouveau compte créé : {full_name} ({role})",
                recipient_emails=[get_admin_recipient()],
                spec=admin_spec,
            )
    else:
        subject = "[JeMentore] Confirmez votre adresse e-mail — Espace Famille"
        spec = dict(
            greeting=f"Bonjour {full_name},",
            intro=[
                f"Votre compte sur la plateforme JeMentore a bien été créé avec l'adresse : {user.email}",
                f"Pour l'activer et accéder à votre tableau de bord, confirmez votre adresse e-mail "
                f"(lien valable {duration_label}).",
            ],
            cta=("Confirmer mon adresse e-mail", confirm_url),
            outro=["Bien cordialement,"],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader="Confirmez votre adresse e-mail pour activer votre compte.",
        )
        if notify_admin:
            admin_spec = dict(
                greeting="Nouvel utilisateur inscrit :",
                details=[("Nom", full_name), ("Rôle", role), ("E-mail", user.email)],
                footer="Notification interne.",
            )
            notify_internal(
                'admin',
                subject=f"[JeMentore - Admin] Nouveau compte créé : {full_name} ({role})",
                recipient_emails=[get_admin_recipient()],
                spec=admin_spec,
            )

    return send_templated_email(subject, [user.email], spec)


@never_break
def send_login_otp_email(user, otp_code: str, expiry_minutes: int = 10, user_agent: str = '', ip_address: str = ''):
    """
    Code de vérification à usage unique (nouvel appareil).
    Le code n'apparaît PAS dans l'objet (visible sur l'écran verrouillé), seulement dans le corps.
    """
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    device_line = user_agent[:120] if user_agent else "Appareil non identifié"
    spec = dict(
        greeting=f"Bonjour {full_name},",
        intro=[
            "Une connexion à votre compte JeMentore a été détectée depuis un nouvel appareil ou navigateur.",
            f"Voici votre code de sécurité à usage unique (valable {pluralize_fr(expiry_minutes, 'minute')}) :",
        ],
        big_code=str(otp_code),
        details=[("Appareil / navigateur", device_line), ("Adresse IP", ip_address or 'Inconnue')],
        outro=[
            f"Si vous n'êtes pas à l'origine de cette connexion, ignorez cet e-mail et contactez "
            f"immédiatement {get_contact_recipient()} afin de changer votre mot de passe.",
            "Ne communiquez jamais ce code, même à quelqu'un qui se présente comme membre de l'équipe.",
        ],
        signature="L'équipe JeMentore (jementore.fr)",
        footer="E-mail automatique, merci de ne pas répondre directement.",
        preheader="Votre code de vérification JeMentore.",
    )
    return send_templated_email("[JeMentore] Votre code de vérification", [user.email], spec)


@never_break
def send_password_reset_email(user, token: str, expiry_minutes: int = 60):
    """Lien sécurisé de réinitialisation du mot de passe."""
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    reset_url = build_site_url(f"/reinitialiser-mot-de-passe?token={quote(str(token))}")
    spec = dict(
        greeting=f"Bonjour {full_name},",
        intro=[
            "Vous avez demandé à réinitialiser le mot de passe de votre compte JeMentore.",
            f"Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe "
            f"(lien valable {pluralize_fr(expiry_minutes, 'minute')}).",
        ],
        cta=("Choisir un nouveau mot de passe", reset_url),
        outro=[
            "Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe actuel "
            "reste inchangé."
        ],
        signature="L'équipe JeMentore (jementore.fr)",
        preheader="Réinitialisation de votre mot de passe.",
    )
    return send_templated_email("[JeMentore] Réinitialisation de votre mot de passe", [user.email], spec)


@never_break
def send_contact_change_code_email(
    user,
    *,
    field: str,
    new_value: str,
    code: str,
    expiry_minutes: int = 10,
):
    """Envoie le code à 6 chiffres requis avant d'appliquer un changement d'e-mail ou de téléphone."""
    if not user:
        return 0

    full_name = user.get_full_name() or user.username
    is_email_change = field == 'EMAIL'
    recipient = new_value if is_email_change else user.email
    if not recipient:
        return 0

    if is_email_change:
        subject = "[JeMentore] Confirmez votre nouvelle adresse e-mail"
        intro = [
            "Une demande de modification de l'adresse e-mail associée à votre compte JeMentore a été effectuée.",
            f"Saisissez le code ci-dessous dans votre espace Profil pour activer {new_value} "
            f"(valable {pluralize_fr(expiry_minutes, 'minute')}) :",
        ]
        details = [
            ("Ancienne adresse", user.email),
            ("Nouvelle adresse demandée", new_value),
        ]
        outro = [
            f"Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre adresse actuelle "
            f"({user.email}) reste inchangée.",
        ]
    else:
        subject = "[JeMentore] Confirmez votre nouveau numéro de téléphone"
        intro = [
            "Vous avez demandé à modifier votre numéro de téléphone / WhatsApp sur JeMentore.",
            f"Saisissez le code ci-dessous dans votre espace Profil pour valider le nouveau numéro "
            f"(valable {pluralize_fr(expiry_minutes, 'minute')}) :",
        ]
        details = [
            ("Numéro actuel", user.phone or "Aucun numéro enregistré"),
            ("Nouveau numéro demandé", new_value),
        ]
        outro = [
            f"Si vous n'êtes pas à l'origine de cette demande, changez votre mot de passe ou contactez "
            f"{get_contact_recipient()}.",
            "Votre numéro actuel n'est pas modifié tant que ce code n'est pas confirmé.",
        ]

    spec = dict(
        greeting=f"Bonjour {full_name},",
        intro=intro,
        big_code=str(code),
        details=details,
        outro=outro,
        signature="L'équipe JeMentore (jementore.fr)",
        footer="E-mail de sécurité automatique, merci de ne pas répondre directement.",
        preheader="Votre code de confirmation de modification de coordonnées.",
    )
    return send_templated_email(subject, [recipient], spec)


@never_break
def send_contact_changed_notice_email(
    *,
    previous_email: str,
    full_name: str,
    field: str,
    new_value: str,
):
    """Prévient l'ancienne adresse e-mail dès qu'un e-mail ou téléphone est modifié."""
    if not previous_email:
        return 0

    label = "adresse e-mail" if field == 'EMAIL' else "numéro de téléphone / WhatsApp"
    spec = dict(
        greeting=f"Bonjour {full_name or previous_email},",
        intro=[
            f"Nous vous confirmons que votre {label} sur JeMentore vient d'être mis à jour après vérification par code.",
        ],
        details=[("Nouvelle coordonnée validée", new_value)],
        outro=[
            f"Si vous n'êtes pas à l'origine de ce changement, contactez immédiatement {get_contact_recipient()}.",
        ],
        signature="L'équipe JeMentore (jementore.fr)",
        preheader=f"Mise à jour de votre {label} JeMentore.",
    )
    return send_templated_email(f"[JeMentore] Mise à jour de votre {label}", [previous_email], spec)
