import logging
from django.core.mail import EmailMessage
from django.conf import settings

logger = logging.getLogger('notifications')


def _extract_pure_email(value: str, fallback: str = 'contact@jementore.fr') -> str:
    if not value:
        return fallback
    if '<' in value and '>' in value:
        return value.split('<', 1)[1].split('>', 1)[0].strip()
    return value.strip()


def _get_noreply_sender() -> str:
    return getattr(settings, 'EMAIL_FROM_NOREPLY', '') or getattr(
        settings, 'DEFAULT_FROM_EMAIL', 'contact@jementore.fr'
    )


def _get_contact_sender() -> str:
    return getattr(settings, 'EMAIL_FROM_CONTACT', '') or getattr(
        settings, 'DEFAULT_FROM_EMAIL', 'contact@jementore.fr'
    )


def _get_contact_recipient() -> str:
    return _extract_pure_email(
        getattr(settings, 'EMAIL_TO_CONTACT', '') or getattr(settings, 'DEFAULT_FROM_EMAIL', 'contact@jementore.fr')
    )


def _get_coordination_recipient() -> str:
    return _extract_pure_email(
        getattr(settings, 'EMAIL_TO_COORDINATION', '') or _get_contact_recipient()
    )


def _get_admin_recipient() -> str:
    return _extract_pure_email(
        getattr(settings, 'EMAIL_TO_ADMIN', '') or _get_contact_recipient()
    )


def _get_tech_recipient() -> str:
    return _extract_pure_email(
        getattr(settings, 'EMAIL_TO_TECH', '') or _get_admin_recipient()
    )


def _get_safeguarding_recipient() -> str:
    return _extract_pure_email(
        getattr(settings, 'SAFEGUARDING_OFFICER_EMAIL', '') or _get_admin_recipient()
    )


def _safe_send_mail(subject, message, recipient_list, from_email=None, reply_to=None):
    """
    Envoi d'e-mail sécurisé qui n'interrompt jamais l'application en cas d'erreur réseau.
    """
    if not recipient_list:
        return 0

    valid_recipients = [r for r in recipient_list if r and '@' in r]
    if not valid_recipients:
        return 0

    sender = from_email or _get_noreply_sender()

    try:
        email = EmailMessage(
            subject=subject,
            body=message,
            from_email=sender,
            to=valid_recipients,
            reply_to=reply_to or None,
        )
        sent = email.send(fail_silently=False)
        logger.info(f"Notification e-mail envoyée de '{sender}' vers {valid_recipients} : '{subject}'")
        return sent
    except Exception as exc:
        logger.error(f"Erreur d'envoi d'e-mail de '{sender}' vers {valid_recipients} : {exc}")
        return 0


def send_liaison_note_notification(note):
    """
    Notifie le bénévole et/ou la famille lors d'un nouveau mot dans le Carnet de Liaison (No-Reply).
    """
    pairing = note.pairing
    author = note.author
    author_name = author.get_full_name() or author.username
    author_role = getattr(author, 'get_role_display', lambda: author.role)()

    recipients = set()
    if pairing.volunteer and pairing.volunteer.email and pairing.volunteer.email != author.email:
        recipients.add(pairing.volunteer.email)

    if pairing.student and pairing.student.parent and pairing.student.parent.email and pairing.student.parent.email != author.email:
        recipients.add(pairing.student.parent.email)

    if pairing.coordinator and pairing.coordinator.email and pairing.coordinator.email != author.email:
        recipients.add(pairing.coordinator.email)

    if not recipients:
        return 0

    student_code = pairing.student.anonymous_code if pairing.student else "Élève"
    subject = f"[JeMentore] Nouveau mot de {author_name} dans le carnet de liaison ({student_code})"

    message = f"""Bonjour,

Un nouveau message vient d'être posté dans le carnet de liaison du binôme {student_code} ({pairing.subject.name}).

Auteur : {author_name} ({author_role})
Date : {note.created_at.strftime('%d/%m/%Y à %H:%M')}

--- Message ---
{note.message}
----------------

Répondez directement depuis votre espace sécurisé :
https://jementore.fr/dashboard

Cordialement,
L'équipe JeMentore
---
Cet e-mail est envoyé automatiquement (ne pas répondre directement à ce message).
Protection des mineurs : Ne partagez jamais vos coordonnées personnelles directes.
"""
    return _safe_send_mail(subject, message, list(recipients), from_email=_get_noreply_sender())


def send_pairing_welcome_notification(pairing):
    """
    Notifie le bénévole et le parent lors de la constitution d'un nouveau binôme (No-Reply).
    """
    recipients = []
    if pairing.volunteer and pairing.volunteer.email:
        recipients.append(pairing.volunteer.email)
    if pairing.student and pairing.student.parent and pairing.student.parent.email:
        recipients.append(pairing.student.parent.email)

    if not recipients:
        return 0

    student_code = pairing.student.anonymous_code
    grade = pairing.student.grade
    subject_name = pairing.subject.name
    volunteer_name = pairing.volunteer.get_full_name() or pairing.volunteer.username

    subject = f"[JeMentore] Nouveau binôme constitué pour l'élève {student_code}"

    message = f"""Bonjour,

Nous avons le plaisir de vous informer qu'un binôme d'accompagnement scolaire a été validé par la coordination pédagogique.

Détails de l'accompagnement :
- Élève : {student_code} (Classe : {grade})
- Tuteur bénévole : {volunteer_name}
- Matière principale : {subject_name}
- Rythme convenu : {pairing.weekly_frequency}

Le carnet de liaison sécurisé est désormais ouvert :
https://jementore.fr/dashboard

Rappel déontologique :
Conformément à notre charte officielle de protection des mineurs, les échanges s'effectuent via la plateforme ou des canaux supervisés.

Bien chaleureusement,
La Coordination Pédagogique — JeMentore
---
E-mail automatique (ne pas répondre directement). Pour nous écrire : {_get_contact_recipient()}
"""
    return _safe_send_mail(subject, message, recipients, from_email=_get_noreply_sender())


def send_session_scheduled_notification(session):
    """
    Rappel de séance planifiée ou modifiée (No-Reply).
    """
    recipients = []
    pairing = session.pairing
    if pairing.volunteer and pairing.volunteer.email:
        recipients.append(pairing.volunteer.email)
    if pairing.student and pairing.student.parent and pairing.student.parent.email:
        recipients.append(pairing.student.parent.email)

    if not recipients:
        return 0

    student_code = pairing.student.anonymous_code if pairing.student else "Élève"
    date_str = session.scheduled_start.strftime('%d/%m/%Y à %H:%M')
    subject = f"[JeMentore] Séance de soutien planifiée le {date_str} ({session.subject.name})"

    session_format = session.get_format_display() if hasattr(session, 'get_format_display') else session.format
    objectives = session.objectives or "Révisions et exercices d'application"

    message = f"""Bonjour,

Une séance d'accompagnement scolaire a été programmée pour l'élève {student_code}.

Détails du cours :
- Matière : {session.subject.name}
- Date et heure : {date_str}
- Format : {session_format}
- Objectif de la séance : {objectives}

En cas d'empêchement ou d'imprévu, merci de prévenir via le carnet de liaison :
https://jementore.fr/dashboard

Bonne séance de travail !
L'équipe JeMentore
---
E-mail automatique (ne pas répondre directement).
"""
    return _safe_send_mail(subject, message, recipients, from_email=_get_noreply_sender())


def send_volunteer_verified_notification(volunteer_profile):
    """
    Félicitations et activation du profil bénévole (No-Reply).
    """
    user = volunteer_profile.user
    if not user.email:
        return 0

    subject = "[JeMentore] Votre candidature bénévole a été validée !"

    message = f"""Bonjour {user.first_name or user.username},

Félicitations ! Votre profil de bénévole accompagnateur a été vérifié et validé par notre équipe de coordination.

Vous êtes désormais éligible pour être mis en relation avec des élèves selon vos matières de prédilection et vos disponibilités.

Prochaines étapes :
1. Dès qu'un besoin correspond à votre profil, vous recevrez une notification de binôme.
2. Consultez également les missions ouvertes sur : https://jementore.fr/missions

Accéder à votre espace bénévole : https://jementore.fr/dashboard

Bienvenue dans l'équipe !
La Coordination des Bénévoles — JeMentore
---
E-mail automatique (ne pas répondre directement). Pour nous écrire : {_get_contact_recipient()}
"""
    return _safe_send_mail(subject, message, [user.email], from_email=_get_noreply_sender())


def send_safeguarding_alert_notification(report):
    """
    Alerte confidentielle prioritaire au Référent Protection des Mineurs.
    """
    officer_email = _get_safeguarding_recipient()
    subject = f"[CONFIDENTIEL - Protection] Signalement {report.report_number}"

    message = f"""ALERTE DE PROTECTION DES MINEURS

Un nouveau signalement sensible vient d'être déposé sur le canal confidentiel sécurisé.

- Numéro de dossier : {report.report_number}
- Niveau d'urgence : {report.urgency if hasattr(report, 'urgency') else 'ÉLEVÉ'}
- Date de transmission : {report.created_at.strftime('%d/%m/%Y à %H:%M')}
- Type de fait : {report.category if hasattr(report, 'category') else 'Signalement de sauvegarde'}

Accéder au dossier sécurisé :
https://jementore.fr/dashboard

Ce message est strictement confidentiel.
Cellule de Protection des Mineurs — JeMentore
"""
    return _safe_send_mail(subject, message, [officer_email], from_email=_get_noreply_sender())


def send_contact_message_notification(contact_msg):
    """
    Notifie l'équipe Contact (To: EMAIL_TO_CONTACT) avec Reply-To sur le visiteur,
    et envoie un accusé de réception No-Reply à l'expéditeur.
    """
    contact_recipient = _get_contact_recipient()

    admin_subject = f"[JeMentore - Contact] {contact_msg.subject}"
    admin_body = f"""Nouveau message reçu depuis le formulaire de contact de jementore.fr :

- Nom : {contact_msg.name}
- E-mail : {contact_msg.email}
- Téléphone / WhatsApp : {contact_msg.phone or 'Non renseigné'}
- Objet : {contact_msg.subject}
- Date : {contact_msg.created_at.strftime('%d/%m/%Y à %H:%M')}

--- Message ---
{contact_msg.message}
----------------

Vous pouvez répondre directement à cet e-mail pour contacter {contact_msg.name}.
"""
    _safe_send_mail(
        admin_subject,
        admin_body,
        [contact_recipient],
        from_email=_get_contact_sender(),
        reply_to=[contact_msg.email] if contact_msg.email else None,
    )

    # Accusé de réception automatique (No-Reply) à l'expéditeur
    if contact_msg.email:
        ack_subject = "[JeMentore] Nous avons bien reçu votre message"
        ack_body = f"""Bonjour {contact_msg.name},

Nous vous confirmons la bonne réception de votre message concernant : « {contact_msg.subject} ».

Notre équipe va l'étudier avec attention et vous répondra depuis {contact_recipient} sous 48h ouvrées.

Rappel de votre message :
« {contact_msg.message} »

Bien cordialement,
L'équipe JeMentore (jementore.fr)
---
Ceci est un accusé de réception automatique, merci de ne pas répondre directement à cet e-mail.
"""
        _safe_send_mail(ack_subject, ack_body, [contact_msg.email], from_email=_get_noreply_sender())


def send_registration_confirmation(user, token=None, expiry_hours=24, notify_admin=True):
    """
    E-mail de confirmation d'inscription (No-Reply) avec lien à durée configurable,
    et alerte optionnelle à la coordination / administration lors de la création initiale.
    """
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    role = getattr(user, 'role', '')
    contact_email = _get_contact_recipient()
    confirm_url = f"https://jementore.fr/confirmer-inscription?token={token}" if token else "https://jementore.fr/login"
    duration_label = f"{expiry_hours} heure{'s' if int(expiry_hours) > 1 else ''}"

    if role == 'VOLUNTEER':
        subject = "[JeMentore] Confirmez votre adresse e-mail (candidature bénévole)"
        body = f"""Bonjour {full_name},

Merci infiniment pour votre inscription en tant que bénévole sur JeMentore (jementore.fr) !

Votre compte a bien été créé avec l'adresse : {user.email}

Pour activer définitivement votre compte et accéder à votre espace personnel, veuillez confirmer votre adresse e-mail en cliquant sur le lien ci-dessous (valable {duration_label}) :
{confirm_url}

Une fois votre e-mail validé, vous serez automatiquement redirigé(e) vers votre espace sur la plateforme.

Prochaines étapes de votre parcours :
1. Examen de votre profil par notre équipe de coordination (sous 48h à 72h).
2. Court entretien d'accueil (téléphone ou WhatsApp) pour confirmer vos disponibilités.
3. Validation de votre profil et mise en relation avec un élève ou une mission.

Chaleureusement,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement). Contact : {contact_email}
"""
        if notify_admin:
            _safe_send_mail(
                f"[JeMentore - Coordination] Nouveau bénévole : {full_name}",
                f"Un nouveau bénévole vient de s'inscrire :\n- Nom : {full_name}\n- E-mail : {user.email}\n- Ville : {user.city or 'Non précisée'} ({user.island})\n\nConsulter le tableau de bord : https://jementore.fr/dashboard\n",
                [_get_coordination_recipient()],
                from_email=_get_noreply_sender(),
                reply_to=[user.email],
            )
    else:
        subject = "[JeMentore] Confirmez votre adresse e-mail — Espace Famille"
        body = f"""Bonjour {full_name},

Votre compte sur la plateforme JeMentore (jementore.fr) a bien été créé avec l'adresse : {user.email}

Pour activer votre compte et accéder à votre tableau de bord, veuillez confirmer votre adresse e-mail en cliquant sur le lien ci-dessous (valable {duration_label}) :
{confirm_url}

Une fois validé, vous serez automatiquement redirigé(e) vers le site.

Bien cordialement,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement). Contact : {contact_email}
"""
        if notify_admin:
            _safe_send_mail(
                f"[JeMentore - Admin] Nouveau compte créé : {full_name} ({role})",
                f"Nouvel utilisateur inscrit :\n- Nom : {full_name}\n- Rôle : {role}\n- E-mail : {user.email}\n",
                [_get_admin_recipient()],
                from_email=_get_noreply_sender(),
            )

    return _safe_send_mail(subject, body, [user.email], from_email=_get_noreply_sender())


def send_mission_application_confirmation(application):
    """
    Confirmation (No-Reply) au bénévole lors de sa postulation à une mission,
    et alerte à la coordination / au porteur de mission.
    """
    volunteer = application.volunteer
    mission = application.mission
    volunteer_name = volunteer.get_full_name() or volunteer.username

    if volunteer and volunteer.email:
        subject = f"[JeMentore] Candidature enregistrée : {mission.title}"
        body = f"""Bonjour {volunteer_name},

Nous vous confirmons que votre candidature à la mission suivante a bien été enregistrée :

- Mission : {mission.title}
- Matière : {mission.subject.name if mission.subject else 'Accompagnement scolaire'}
- Zone : {mission.island} {f'({mission.city})' if mission.city else ''}
- Format : {mission.get_format_display()}
- Engagement : {mission.expected_commitment}

Votre message de motivation a été transmis à notre coordination pédagogique et au référent de la mission.

Suivez vos candidatures depuis votre espace bénévole :
https://jementore.fr/dashboard

Merci pour votre engagement !
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement). Contact : {_get_contact_recipient()}
"""
        _safe_send_mail(subject, body, [volunteer.email], from_email=_get_noreply_sender())

    coord_recipients = {_get_coordination_recipient()}
    if getattr(mission, 'contact_email', None):
        coord_recipients.add(mission.contact_email)

    _safe_send_mail(
        f"[JeMentore - Coordination] Postulation : {volunteer_name} -> {mission.title}",
        f"""Nouvelle candidature reçue pour la mission « {mission.title} » :

- Bénévole : {volunteer_name} ({volunteer.email})
- Téléphone : {getattr(volunteer, 'phone', '') or 'Non renseigné'}
- Motivation / Disponibilités :
{application.motivation}

Gérer les candidatures sur : https://jementore.fr/dashboard
""",
        list(coord_recipients),
        from_email=_get_contact_sender(),
        reply_to=[volunteer.email] if volunteer and volunteer.email else None,
    )


def send_public_mission_confirmation(mission):
    """
    Confirmation (No-Reply) de publication d'une mission de bénévolat + alerte Coordination.
    """
    recipient = getattr(mission, 'contact_email', '') or (mission.creator.email if mission.creator else '')
    if recipient:
        _safe_send_mail(
            f"[JeMentore] Votre appel à bénévoles est publié : {mission.title}",
            f"""Bonjour {mission.published_by},

Votre mission « {mission.title} » a bien été enregistrée et publiée sur JeMentore (jementore.fr).

- Établissement / Porteur : {mission.organization_name}
- Matière : {mission.subject.name if mission.subject else 'Général'}
- Niveau : {mission.school_level}
- Zone : {mission.island} {f'({mission.city})' if mission.city else ''}

Consulter l'annonce en ligne : https://jementore.fr/missions/{mission.id}

Vous recevrez une notification dès qu'un bénévole postulera.

Cordialement,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement).
""",
            [recipient],
            from_email=_get_noreply_sender(),
        )

    _safe_send_mail(
        f"[JeMentore - Coordination] Nouvelle mission publiée : {mission.title}",
        f"Nouvelle mission publiée par {mission.published_by} ({mission.organization_name}) :\nhttps://jementore.fr/missions/{mission.id}\n",
        [_get_coordination_recipient()],
        from_email=_get_noreply_sender(),
        reply_to=[recipient] if recipient else None,
    )


def send_support_request_confirmation(support_request):
    """
    Confirmation d'inscription d'un élève (No-Reply) + alerte anonyme à la Coordination.
    """
    student = support_request.student
    parent = support_request.requested_by
    subjects_list = ", ".join(s.name for s in support_request.subjects.all()) or "À préciser"

    if parent and parent.email:
        parent_name = parent.get_full_name() or parent.username
        subject = f"[JeMentore] Demande d'accompagnement enregistrée ({student.anonymous_code})"
        body = f"""Bonjour {parent_name},

Nous avons bien enregistré votre demande d'accompagnement scolaire gratuit pour votre enfant sur JeMentore (jementore.fr).

Récapitulatif confidentiel de votre dossier :
- Code élève anonymisé : {student.anonymous_code} (à conserver)
- Classe : {student.grade} ({student.get_school_level_display()})
- Matières demandées : {subjects_list}
- Format souhaité : {support_request.get_format_preference_display()}
- Localisation : {student.city} ({student.get_island_display()})

Notre coordination pédagogique analyse votre demande et vous attribue un tuteur bénévole qualifié dans les meilleurs délais.
Suivez l'avancement du dossier sur : https://jementore.fr/dashboard

Bien cordialement,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement). Contact : {_get_contact_recipient()}
"""
        _safe_send_mail(subject, body, [parent.email], from_email=_get_noreply_sender())

    _safe_send_mail(
        f"[JeMentore - Coordination] Nouvel élève {student.anonymous_code} ({student.grade})",
        f"""Nouvelle demande d'accompagnement scolaire déposée :

- Code anonymisé : {student.anonymous_code}
- Classe : {student.grade} ({student.get_school_level_display()})
- Localisation : {student.city} ({student.get_island_display()})
- Matières : {subjects_list}
- Urgence : {support_request.get_urgency_display()}
- Format : {support_request.get_format_preference_display()}

Attribuer un tuteur sur : https://jementore.fr/dashboard
""",
        [_get_coordination_recipient()],
        from_email=_get_noreply_sender(),
    )


def send_donation_pledge_confirmation(donation):
    """
    Accusé de réception (No-Reply) pour une promesse de don + notification à l'Admin / Contact.
    """
    contact_email = _get_contact_recipient()
    if donation.donor_email:
        _safe_send_mail(
            "[JeMentore] Merci pour votre promesse de don",
            f"""Bonjour {donation.donor_name},

Nous vous remercions chaleureusement pour votre promesse de soutien en faveur des élèves accompagnés par JeMentore (jementore.fr).

Récapitulatif :
- Montant / Nature : {donation.amount} {donation.currency}
- Affectation souhaitée : {donation.allocation}

Notre équipe va vous recontacter très prochainement depuis {contact_email} avec les modalités pratiques.

Avec toute notre gratitude,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement).
""",
            [donation.donor_email],
            from_email=_get_noreply_sender(),
        )

    _safe_send_mail(
        f"[JeMentore - Admin / Don] Promesse de {donation.donor_name} ({donation.amount} {donation.currency})",
        f"""Nouvelle promesse de don reçue :
- Donateur : {donation.donor_name} ({donation.donor_email or 'e-mail non fourni'})
- Montant : {donation.amount} {donation.currency}
- Affectation : {donation.allocation}
- Notes : {donation.notes or 'Aucune'}
""",
        [_get_admin_recipient()],
        from_email=_get_contact_sender(),
        reply_to=[donation.donor_email] if donation.donor_email else None,
    )


def send_tech_alert(title: str, details: str):
    """
    Alerte dédiée à l'équipe technique (EMAIL_TO_TECH).
    """
    return _safe_send_mail(
        f"[JeMentore - Technique] {title}",
        f"""Alerte technique de la plateforme jementore.fr :

{details}
""",
        [_get_tech_recipient()],
        from_email=_get_noreply_sender(),
    )


def send_login_otp_email(user, otp_code: str, expiry_minutes: int = 10, user_agent: str = '', ip_address: str = ''):
    """
    Envoie un code de vérification à usage unique (OTP) lors d'une connexion depuis un nouvel appareil.
    """
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    contact_email = _get_contact_recipient()
    duration_label = f"{expiry_minutes} minute{'s' if int(expiry_minutes) > 1 else ''}"
    device_line = user_agent[:120] if user_agent else "Appareil non identifié"
    ip_line = ip_address or "Inconnue"

    subject = f"[JeMentore] Code de vérification : {otp_code}"
    body = f"""Bonjour {full_name},

Une connexion à votre compte JeMentore (jementore.fr) a été détectée depuis un nouvel appareil ou navigateur.

Voici votre code de sécurité à usage unique (valable {duration_label}) :

    {otp_code}

Détails de la tentative :
- Appareil / Navigateur : {device_line}
- Adresse IP : {ip_line}

Si vous n'êtes pas à l'origine de cette connexion, ignorez cet e-mail et contactez immédiatement notre équipe à {contact_email} afin de changer votre mot de passe.

Bien cordialement,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement).
"""
    return _safe_send_mail(subject, body, [user.email], from_email=_get_noreply_sender())


def send_password_reset_email(user, token: str, expiry_minutes: int = 60):
    """
    Envoie un lien sécurisé de réinitialisation de mot de passe (No-Reply).
    """
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    contact_email = _get_contact_recipient()
    reset_url = f"https://jementore.fr/reinitialiser-mot-de-passe?token={token}"

    subject = "[JeMentore] Réinitialisation de votre mot de passe"
    body = f"""Bonjour {full_name},

Vous avez demandé à réinitialiser le mot de passe de votre compte JeMentore (jementore.fr).

Cliquez sur le lien ci-dessous pour choisir un nouveau mot de passe (valable {expiry_minutes} minutes) :
{reset_url}

Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet e-mail en toute sécurité : votre mot de passe actuel reste inchangé.

Bien cordialement,
L'équipe JeMentore (jementore.fr)
---
E-mail automatique (ne pas répondre directement). Contact : {contact_email}
"""
    return _safe_send_mail(subject, body, [user.email], from_email=_get_noreply_sender())
