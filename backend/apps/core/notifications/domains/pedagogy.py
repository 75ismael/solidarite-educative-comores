"""
Notifications pédagogiques (demandes d'accompagnement, binômes, séances, carnet de liaison).
"""
from __future__ import annotations

from ..config import build_site_url, get_coordination_recipient
from ..dispatcher import notify_internal
from ..formatting import format_datetime, format_student_code
from ..transports.base import never_break
from ..transports.email import send_templated_email


@never_break
def send_liaison_note_notification(note):
    """
    Prévient les personnes du binôme d'un nouveau mot dans le carnet de liaison.
    Le contenu du message n'est volontairement PAS envoyé par e-mail (protection des mineurs).
    """
    pairing = note.pairing
    author = note.author
    author_name = author.get_full_name() or author.username
    author_role = getattr(author, 'get_role_display', lambda: getattr(author, 'role', ''))()

    candidates = [
        getattr(pairing, 'volunteer', None),
        getattr(getattr(pairing, 'student', None), 'parent', None),
        getattr(pairing, 'coordinator', None),
    ]
    recipients = {u.email for u in candidates if u and u.email and u.email != author.email}
    if not recipients:
        return 0

    code = format_student_code(pairing)
    subject = f"[JeMentore] Nouveau mot dans le carnet de liaison ({code})"
    spec = dict(
        greeting="Bonjour,",
        intro=[f"Un nouveau message a été publié dans le carnet de liaison du binôme {code} ({pairing.subject.name})."],
        details=[("Auteur", f"{author_name} ({author_role})"), ("Date", format_datetime(note.created_at))],
        cta=("Lire le message dans mon espace sécurisé", build_site_url('/dashboard')),
        outro=[
            "Pour votre sécurité, le contenu des échanges n'est visible que depuis votre espace. "
            "Protection des mineurs : ne partagez jamais vos coordonnées personnelles directes."
        ],
        preheader="Un nouveau message vous attend dans votre espace sécurisé.",
    )
    return send_templated_email(subject, list(recipients), spec)


@never_break
def send_pairing_welcome_notification(pairing):
    """Notifie le bénévole et le parent lors de la constitution d'un binôme."""
    student = getattr(pairing, 'student', None)
    volunteer = getattr(pairing, 'volunteer', None)

    recipients = []
    if volunteer and volunteer.email:
        recipients.append(volunteer.email)
    if student and student.parent and student.parent.email:
        recipients.append(student.parent.email)
    if not recipients or not student or not volunteer:
        return 0

    volunteer_name = volunteer.get_full_name() or volunteer.username
    parent_user = getattr(student, 'parent', None)
    parent_summary = (
        f"{parent_user.get_full_name() or parent_user.username}"
        + (f" — Tél : {parent_user.phone}" if getattr(parent_user, 'phone', '') else '')
        + (f" — {parent_user.email}" if getattr(parent_user, 'email', '') else '')
    ) if parent_user else 'Non renseigné'

    subject = f"[JeMentore] Nouveau binôme constitué pour {student.full_name} ({student.anonymous_code})"
    spec = dict(
        greeting="Bonjour,",
        intro=[
            "Nous avons le plaisir de vous informer qu'un binôme d'accompagnement scolaire a été validé "
            "par la coordination pédagogique."
        ],
        details=[
            ("Élève", f"{student.full_name} ({student.anonymous_code}) — Classe : {student.grade}"),
            (
                "Établissement & lieu",
                f"{student.school_name + ' — ' if student.school_name else ''}{student.city} ({student.get_island_display()})",
            ),
            ("Parent / Responsable", parent_summary),
            ("Tuteur bénévole", volunteer_name),
            ("Matière principale", pairing.subject.name),
            ("Rythme convenu", pairing.weekly_frequency),
        ],
        cta=("Ouvrir le carnet de liaison", build_site_url('/dashboard')),
        outro=[
            "Rappel déontologique : conformément à notre charte de protection des mineurs, les échanges "
            "et bilans restent tracés sur la plateforme."
        ],
        signature="La Coordination Pédagogique — JeMentore",
        preheader="Votre binôme d'accompagnement est constitué.",
    )
    return send_templated_email(subject, recipients, spec)


@never_break
def send_session_scheduled_notification(session):
    """Rappel de séance planifiée ou modifiée."""
    pairing = session.pairing
    recipients = []
    if pairing.volunteer and pairing.volunteer.email:
        recipients.append(pairing.volunteer.email)
    if pairing.student and pairing.student.parent and pairing.student.parent.email:
        recipients.append(pairing.student.parent.email)
    if not recipients:
        return 0

    code = format_student_code(pairing)
    date_str = format_datetime(session.scheduled_at)
    subject_name = pairing.subject.name if getattr(pairing, 'subject', None) else 'Accompagnement scolaire'
    session_format = session.get_mode_display() if hasattr(session, 'get_mode_display') else session.mode
    objectives = session.title or "Révisions et exercices d'application"

    subject = f"[JeMentore] Séance de soutien planifiée le {date_str} ({subject_name})"
    spec = dict(
        greeting="Bonjour,",
        intro=[f"Une séance d'accompagnement scolaire a été programmée pour l'élève {code}."],
        details=[
            ("Matière", subject_name),
            ("Date et heure", date_str),
            ("Format", session_format),
            ("Lieu / lien", getattr(session, 'location_or_link', '') or 'À confirmer'),
            ("Objectif", objectives),
        ],
        cta=("Ouvrir mon espace", build_site_url('/dashboard')),
        outro=[
            "En cas d'empêchement ou d'imprévu, merci de prévenir via le carnet de liaison.",
            "Bonne séance de travail !",
        ],
        preheader=f"Séance le {date_str}.",
    )
    return send_templated_email(subject, recipients, spec)


@never_break
def send_session_today_reminder_email(session):
    """Prévient le bénévole le jour même qu'il a cours avec son élève."""
    pairing = session.pairing
    volunteer = getattr(pairing, 'volunteer', None)
    if not volunteer or not volunteer.email:
        return 0

    volunteer_name = volunteer.get_full_name() or volunteer.username
    code = format_student_code(pairing)
    date_str = format_datetime(session.scheduled_at)
    subject_name = pairing.subject.name if getattr(pairing, 'subject', None) else 'Accompagnement scolaire'
    session_format = session.get_mode_display() if hasattr(session, 'get_mode_display') else session.mode

    subject = f"[JeMentore] Rappel : vous avez cours aujourd'hui avec {code}"
    spec = dict(
        greeting=f"Bonjour {volunteer_name},",
        intro=[
            f"Petit rappel : vous avez une séance de mentorat prévue aujourd'hui avec {code}.",
        ],
        details=[
            ("Séance", session.title),
            ("Matière", subject_name),
            ("Heure prévue", date_str),
            ("Format", session_format),
            ("Lieu / lien", getattr(session, 'location_or_link', '') or 'Votre canal habituel'),
            ("Durée estimée", f"{session.duration_minutes} minutes"),
        ],
        cta=("Préparer ma séance dans mon espace", build_site_url('/dashboard')),
        outro=[
            "Après la séance, pensez à compléter votre évaluation et à déposer un mot dans le carnet de liaison.",
            "Belle séance avec votre élève !",
        ],
        signature="La Coordination Pédagogique — JeMentore",
        preheader=f"Vous avez cours aujourd'hui ({date_str}) avec {code}.",
    )
    return send_templated_email(subject, [volunteer.email], spec)


@never_break
def send_post_session_evaluation_reminder_email(session):
    """Rappelle au bénévole après la fin du cours de remplir l'évaluation et le carnet de liaison."""
    pairing = session.pairing
    volunteer = getattr(pairing, 'volunteer', None)
    if not volunteer or not volunteer.email:
        return 0

    volunteer_name = volunteer.get_full_name() or volunteer.username
    code = format_student_code(pairing)
    date_str = format_datetime(session.scheduled_at)
    subject_name = pairing.subject.name if getattr(pairing, 'subject', None) else 'Accompagnement scolaire'

    subject = f"[JeMentore] N'oubliez pas l'évaluation et le carnet de liaison ({code})"
    spec = dict(
        greeting=f"Bonjour {volunteer_name},",
        intro=[
            f"Votre séance « {session.title} » avec {code} ({subject_name}) est maintenant terminée.",
            "Pour assurer un suivi de qualité auprès de l'élève, de sa famille et de la coordination, merci de compléter :",
        ],
        details=[
            ("1. Évaluation de séance", "Présence, compréhension, problèmes rencontrés et axes d'amélioration du mentorat"),
            ("2. Carnet de liaison", "Un court bilan visible par les parents et la coordination"),
            ("Séance concernée", f"{session.title} ({date_str})"),
        ],
        cta=("Faire l'évaluation et remplir le carnet", build_site_url('/dashboard')),
        outro=[
            "Vos retours (difficultés techniques, réseau, supports manquants ou bonnes pratiques) permettent à "
            "l'équipe d'améliorer rapidement le fonctionnement du mentorat.",
        ],
        signature="La Coordination Pédagogique — JeMentore",
        preheader="Complétez votre évaluation de séance et le carnet de liaison.",
    )
    return send_templated_email(subject, [volunteer.email], spec)


@never_break
def send_session_feedback_admin_alert(report):
    """Alerte la coordination / admin (Email + OCI ONS) lorsqu'un bénévole signale des problèmes ou suggestions."""
    issues = list(getattr(report, 'encountered_issues', None) or [])
    suggestions = (getattr(report, 'improvement_suggestions', '') or '').strip()
    if not issues and not suggestions:
        return 0

    session = report.session
    pairing = session.pairing
    volunteer = getattr(pairing, 'volunteer', None)
    volunteer_name = (volunteer.get_full_name() or volunteer.username) if volunteer else 'Bénévole'
    code = format_student_code(pairing)

    issue_labels = dict(getattr(report, 'ISSUE_CHOICES', []))
    issues_text = ', '.join(issue_labels.get(item, item) for item in issues) or 'Aucun problème coché'

    spec = dict(
        greeting="Retour mentorat à prendre en note :",
        intro=[
            f"{volunteer_name} vient de soumettre une évaluation de séance comportant des points de vigilance ou propositions d'amélioration.",
        ],
        details=[
            ("Élève", code),
            ("Séance", session.title),
            ("Bénévole", f"{volunteer_name} ({getattr(volunteer, 'email', '')})"),
            ("Problèmes signalés", issues_text),
            ("Carnet de liaison complété", 'Oui' if getattr(report, 'liaison_note_updated', False) else 'Non encore'),
        ],
        quote=("Suggestions / précisions pour le bon fonctionnement", suggestions) if suggestions else None,
        cta=("Prendre note dans le tableau de bord", build_site_url('/dashboard')),
        footer="Notification interne — Suivi qualité du mentorat.",
        preheader=f"Retour séance à examiner ({code}).",
    )
    return notify_internal(
        'coordination',
        subject=f"[JeMentore - Suivi Mentorat] Retour de séance ({code})",
        recipient_emails=[get_coordination_recipient()],
        spec=spec,
    )


@never_break
def send_support_request_confirmation(support_request):
    """Confirmation de demande d'accompagnement + alerte à la coordination (Email + OCI ONS)."""
    student = support_request.student
    parent = support_request.requested_by
    subjects_list = ", ".join(s.name for s in support_request.subjects.all()) or "À préciser"

    sent = 0
    if parent and parent.email:
        parent_name = parent.get_full_name() or parent.username
        spec = dict(
            greeting=f"Bonjour {parent_name},",
            intro=[
                f"Nous avons bien enregistré votre demande d'accompagnement scolaire gratuit pour {student.full_name}.",
                "Récapitulatif de votre dossier :",
            ],
            details=[
                ("Élève", f"{student.full_name}"),
                ("Référence dossier", student.anonymous_code),
                ("Classe", f"{student.grade} ({student.get_school_level_display()})"),
                ("Établissement", student.school_name or "Non précisé"),
                ("Matières demandées", subjects_list),
                ("Format souhaité", support_request.get_format_preference_display()),
                ("Localisation", f"{student.city} ({student.get_island_display()})"),
            ],
            cta=("Suivre l'avancement du dossier", build_site_url('/dashboard')),
            outro=[
                "Notre coordination pédagogique analyse votre demande et vous attribue un tuteur bénévole "
                "qualifié dans les meilleurs délais."
            ],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader="Votre demande d'accompagnement est enregistrée.",
        )
        sent = send_templated_email(
            f"[JeMentore] Demande d'accompagnement enregistrée — {student.full_name} ({student.anonymous_code})",
            [parent.email],
            spec,
        )

    parent_name_coord = (parent.get_full_name() or parent.username) if parent else "Non renseigné"
    parent_contact_coord = " / ".join(
        part for part in [getattr(parent, 'phone', ''), getattr(parent, 'email', '')] if part
    ) or "Non renseigné"
    coord_spec = dict(
        greeting="Nouvelle demande d'accompagnement scolaire déposée :",
        details=[
            ("Élève", f"{student.full_name} ({student.anonymous_code})"),
            ("Classe", f"{student.grade} ({student.get_school_level_display()})"),
            ("Établissement", student.school_name or "Non précisé"),
            ("Localisation", f"{student.city} ({student.get_island_display()})"),
            ("Parent / Responsable", f"{parent_name_coord} ({parent_contact_coord})"),
            ("Matières", subjects_list),
            ("Urgence", support_request.get_urgency_display()),
            ("Format", support_request.get_format_preference_display()),
        ],
        cta=("Attribuer un tuteur", build_site_url('/dashboard')),
        footer="Notification interne — Espace sécurisé JeMentore.",
    )
    notify_internal(
        'coordination',
        subject=f"[JeMentore - Coordination] Nouvel élève : {student.full_name} ({student.grade})",
        recipient_emails=[get_coordination_recipient()],
        spec=coord_spec,
    )
    return sent
