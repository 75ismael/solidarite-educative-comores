"""
Notifications e-mail de JeMentore (jementore.fr) — version HTML + texte.

Chaque e-mail est décrit une seule fois (salutation, paragraphes, détails, bouton...)
puis rendu en deux versions : HTML (aux couleurs du site avec logo intégré en CID)
et texte brut (secours).
"""
from __future__ import annotations

from email.mime.image import MIMEImage
import functools
import logging
from pathlib import Path
from urllib.parse import quote

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.utils import timezone
from django.utils.html import escape

logger = logging.getLogger('notifications')

INLINE_LOGO_CID = 'jementore-logo@jementore.fr'


# --------------------------------------------------------------------------- #
# Réglages et adresses
# --------------------------------------------------------------------------- #

def _site_url() -> str:
    return getattr(settings, 'SITE_URL', 'https://jementore.fr').rstrip('/')


def _url(path: str = '') -> str:
    return f"{_site_url()}{path}"


def _brand_color() -> str:
    return getattr(settings, 'EMAIL_BRAND_COLOR', '#12355B')


def _accent_color() -> str:
    return getattr(settings, 'EMAIL_ACCENT_COLOR', '#FFB627')


def _teal_color() -> str:
    return getattr(settings, 'EMAIL_TEAL_COLOR', '#0E7C86')


def _logo_url() -> str:
    return getattr(settings, 'EMAIL_LOGO_URL', _url('/logo.png'))


def _find_local_logo_path() -> Path | None:
    """Localise le fichier logo.png du site pour l'embarquer en pièce jointe inline (CID)."""
    if not getattr(settings, 'EMAIL_INLINE_LOGO', True):
        return None
    base_dir = Path(getattr(settings, 'BASE_DIR', Path(__file__).resolve().parents[2]))
    candidates = [
        base_dir.parent / 'frontend' / 'public' / 'logo.png',
        base_dir.parent / 'frontend' / 'dist' / 'logo.png',
        base_dir / 'static' / 'logo.png',
    ]
    for path in candidates:
        if path.is_file():
            return path
    return None


def _logo_img_src() -> str:
    return f'cid:{INLINE_LOGO_CID}' if _find_local_logo_path() is not None else _logo_url()


def _attach_html_with_logo(email_msg: EmailMultiAlternatives, html_message: str | None) -> None:
    """Attache la version HTML et embarque le logo du site en CID si disponible."""
    if not html_message:
        return
    email_msg.attach_alternative(html_message, 'text/html')
    logo_path = _find_local_logo_path()
    if logo_path is not None and f'cid:{INLINE_LOGO_CID}' in html_message:
        try:
            logo_bytes = logo_path.read_bytes()
            image = MIMEImage(logo_bytes, _subtype='png')
            image.add_header('Content-ID', f'<{INLINE_LOGO_CID}>')
            image.add_header('Content-Disposition', 'inline', filename='logo.png')
            email_msg.mixed_subtype = 'related'
            email_msg.attach(image)
        except Exception as exc:
            logger.warning("Impossible d'attacher le logo inline dans l'e-mail : %s", exc)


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
    return _extract_pure_email(getattr(settings, 'EMAIL_TO_COORDINATION', '') or _get_contact_recipient())


def _get_admin_recipient() -> str:
    return _extract_pure_email(getattr(settings, 'EMAIL_TO_ADMIN', '') or _get_contact_recipient())


def _get_tech_recipient() -> str:
    return _extract_pure_email(getattr(settings, 'EMAIL_TO_TECH', '') or _get_admin_recipient())


def _get_safeguarding_recipient() -> str:
    return _extract_pure_email(getattr(settings, 'SAFEGUARDING_OFFICER_EMAIL', '') or _get_admin_recipient())


# --------------------------------------------------------------------------- #
# Petits utilitaires
# --------------------------------------------------------------------------- #

def _clean_subject(value) -> str:
    """Un objet d'e-mail ne doit jamais contenir de retour à la ligne (injection d'en-têtes)."""
    return ' '.join(str(value or '').split())[:200]


def _fmt_dt(dt) -> str:
    """Date/heure au fuseau local (évite l'affichage en UTC)."""
    if dt is None:
        return ''
    if timezone.is_aware(dt):
        dt = timezone.localtime(dt)
    return dt.strftime('%d/%m/%Y à %H:%M')


def _plural(n, word: str) -> str:
    n = int(n)
    return f"{n} {word}{'s' if n > 1 else ''}"


def _zone(mission) -> str:
    island = getattr(mission, 'island', '') or ''
    city = getattr(mission, 'city', '') or ''
    return f"{island} ({city})".strip() if city else island


def _student_code(pairing) -> str:
    student = getattr(pairing, 'student', None)
    if not student:
        return 'Élève'
    return f"{student.full_name} ({student.anonymous_code})"


# --------------------------------------------------------------------------- #
# Construction du message (texte + HTML à partir de la même description)
# --------------------------------------------------------------------------- #

def _build_email(
    greeting: str,
    intro=(),
    details=(),
    cta=None,
    big_code: str = '',
    quote=None,
    outro=(),
    signature: str = "L'équipe JeMentore",
    footer: str = '',
    preheader: str = '',
):
    """
    Retourne (texte, html).

    - intro / outro : liste de paragraphes
    - details       : liste de (libellé, valeur)
    - cta           : (libellé du bouton, URL)
    - big_code      : code à afficher en grand (OTP)
    - quote         : (titre, texte) pour afficher un message reçu
    """
    footer = footer or (
        f"E-mail automatique, merci de ne pas répondre directement. "
        f"Contact : {_get_contact_recipient()}"
    )
    brand, accent, teal = _brand_color(), _accent_color(), _teal_color()

    # ---------- Texte brut ----------
    t = [greeting, '']
    for p in intro:
        t += [p, '']
    if big_code:
        t += [f'Code de vérification : {big_code}', '']
    if details:
        t += [f'- {label} : {value}' for label, value in details] + ['']
    if quote:
        t += [f'--- {quote[0]} ---', quote[1], '----------------', '']
    if cta:
        t += [f'{cta[0]} :', cta[1], '']
    for p in outro:
        t += [p, '']
    t += [signature, '---', footer]
    text = '\n'.join(t) + '\n'

    # ---------- HTML ----------
    def para(p):
        return (
            f'<p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#334155;">'
            f'{escape(p).replace(chr(10), "<br>")}</p>'
        )

    h = []
    h.append(para(greeting))
    h += [para(p) for p in intro]

    if big_code:
        code_str = str(big_code).strip()
        h.append(
            f'<table role="presentation" cellpadding="0" cellspacing="0" width="100%" '
            f'style="margin:10px 0 22px 0;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:14px;">'
            f'<tr><td style="padding:18px 20px;text-align:center;">'
            f'<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;'
            f'color:{teal};margin-bottom:10px;">Code de sécurité à usage unique</div>'
            f'<div style="display:inline-block;padding:14px 20px 14px 28px;background:#FFFFFF;'
            f'border:2px dashed {teal};border-radius:12px;font-family:\'SFMono-Regular\',Consolas,Menlo,monospace;'
            f'font-size:32px;font-weight:800;letter-spacing:10px;color:{brand};'
            f'-webkit-user-select:all;-moz-user-select:all;-ms-user-select:all;user-select:all;">'
            f'{escape(code_str)}</div>'
            f'<div style="margin-top:12px;font-size:12px;color:#475569;line-height:1.5;">'
            f'Cliquez ou appuyez longuement sur le code pour le copier en un geste :<br>'
            f'<span style="display:inline-block;margin-top:6px;padding:4px 10px;background:#E2E8F0;'
            f'border-radius:6px;font-family:\'SFMono-Regular\',Consolas,Menlo,monospace;'
            f'font-size:14px;font-weight:700;color:#0F172A;letter-spacing:1px;'
            f'-webkit-user-select:all;-moz-user-select:all;-ms-user-select:all;user-select:all;">'
            f'{escape(code_str)}</span></div>'
            f'</td></tr></table>'
        )
    if details:
        rows = ''.join(
            f'<tr><td style="padding:6px 14px 6px 0;font-size:13px;color:#64748B;vertical-align:top;'
            f'white-space:nowrap;">{escape(str(label))}</td>'
            f'<td style="padding:6px 0;font-size:14px;color:#0F172A;font-weight:600;">{escape(str(value))}</td></tr>'
            for label, value in details
        )
        h.append(
            f'<table role="presentation" cellpadding="0" cellspacing="0" width="100%" '
            f'style="margin:0 0 20px 0;padding:14px 18px;background:#FAF9F6;border-left:4px solid {accent};'
            f'border-radius:8px;"><tr><td><table role="presentation" cellpadding="0" cellspacing="0">{rows}</table>'
            f'</td></tr></table>'
        )
    if quote:
        h.append(
            f'<div style="margin:0 0 20px 0;padding:14px 18px;border:1px solid #E2E8F0;border-radius:10px;background:#FFFFFF;">'
            f'<div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:{teal};margin-bottom:6px;">'
            f'{escape(quote[0])}</div>'
            f'<div style="font-size:14px;line-height:1.65;color:#1E293B;">'
            f'{escape(quote[1]).replace(chr(10), "<br>")}</div></div>'
        )
    if cta:
        h.append(
            f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin:10px 0 20px 0;"><tr>'
            f'<td style="background:{brand};border-radius:999px;">'
            f'<a href="{escape(cta[1])}" style="display:inline-block;padding:13px 28px;color:#FFFFFF;'
            f'font-size:14px;font-weight:700;text-decoration:none;">{escape(cta[0])}</a></td></tr></table>'
            f'<div style="margin:0 0 18px 0;padding:10px 14px;background:#F8FAFC;border:1px solid #E2E8F0;'
            f'border-radius:8px;font-size:12px;color:#64748B;line-height:1.5;">'
            f'Le bouton ne s&apos;ouvre pas ? Cliquez ou copiez ce lien :<br>'
            f'<a href="{escape(cta[1])}" style="color:{teal};word-break:break-all;font-weight:600;'
            f'-webkit-user-select:all;user-select:all;">{escape(cta[1])}</a></div>'
        )
    h += [para(p) for p in outro]
    h.append(f'<p style="margin:24px 0 0 0;font-size:15px;font-weight:600;color:{brand};">{escape(signature)}</p>')
    body_html = '\n'.join(h)

    logo_src = _logo_img_src()
    html = f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>JeMentore</title>
</head>
<body style="margin:0;padding:0;background:#F4F6F8;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{escape(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F8;">
  <tr><td align="center" style="padding:28px 12px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0"
           style="width:100%;max-width:600px;background:#FFFFFF;border-radius:16px;overflow:hidden;
                  border:1px solid #E2E8F0;font-family:'Plus Jakarta Sans','Segoe UI',Roboto,Arial,sans-serif;">
      <tr>
        <td style="height:5px;line-height:5px;font-size:0;background:linear-gradient(90deg,{brand} 0%,{teal} 55%,{accent} 100%);">&nbsp;</td>
      </tr>
      <tr><td style="padding:24px 32px 20px 32px;text-align:center;background:#FFFFFF;border-bottom:1px solid #E2E8F0;">
        <a href="{escape(_url('/'))}" style="text-decoration:none;display:inline-block;">
          <img src="{escape(logo_src)}" alt="JeMentore" width="190"
               style="width:100%;max-width:190px;height:auto;display:block;margin:0 auto;border:0;
                      font-family:Arial,sans-serif;font-size:20px;font-weight:bold;color:{brand};">
        </a>
        <div style="margin-top:6px;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:{teal};">
          Solidarité Éducative &bull; Comores &amp; Diaspora
        </div>
      </td></tr>
      <tr><td style="padding:28px 32px;">
{body_html}
      </td></tr>
      <tr><td style="padding:18px 32px;background:#FAF9F6;border-top:1px solid #E2E8F0;text-align:center;
                     font-size:12px;line-height:1.55;color:#64748B;
                     font-family:'Plus Jakarta Sans','Segoe UI',Roboto,Arial,sans-serif;">
        {escape(footer)}<br>
        <a href="{escape(_url('/'))}" style="color:{brand};font-weight:600;text-decoration:none;">jementore.fr</a>
        &nbsp;&bull;&nbsp; Ngazidja &bull; Ndzuwani &bull; Mwali
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>"""
    return text, html


# --------------------------------------------------------------------------- #
# Envoi
# --------------------------------------------------------------------------- #

def _safe_send_mail(subject, message, recipient_list, from_email=None, reply_to=None, html_message=None):
    """
    Envoi d'e-mail (texte + HTML) qui n'interrompt jamais l'application en cas d'erreur réseau.
    """
    if not recipient_list:
        return 0

    valid_recipients = [r for r in recipient_list if r and '@' in r]
    if not valid_recipients:
        return 0

    sender = from_email or _get_noreply_sender()
    subject = _clean_subject(subject)

    try:
        email = EmailMultiAlternatives(
            subject=subject,
            body=message,
            from_email=sender,
            to=valid_recipients,
            reply_to=reply_to or None,
        )
        _attach_html_with_logo(email, html_message)
        sent = email.send(fail_silently=False)
        logger.info("Notification e-mail envoyée de '%s' vers %s : '%s'", sender, valid_recipients, subject)
        return sent
    except Exception as exc:
        logger.error("Erreur d'envoi d'e-mail de '%s' vers %s : %s", sender, valid_recipients, exc)
        return 0


def _plain_fallback(spec: dict) -> str:
    """Texte brut minimal, utilisé si la construction du HTML échoue."""
    parts = [str(spec.get('greeting', ''))]
    parts += [str(p) for p in spec.get('intro', ())]
    parts += [f"- {label} : {value}" for label, value in spec.get('details', ())]
    if spec.get('big_code'):
        parts.append(str(spec['big_code']))
    if spec.get('cta'):
        parts.append(f"{spec['cta'][0]} : {spec['cta'][1]}")
    parts += [str(p) for p in spec.get('outro', ())]
    parts.append(str(spec.get('signature', "L'équipe JeMentore")))
    return '\n\n'.join(p for p in parts if p) + '\n'


def _send(subject, recipients, spec: dict, from_email=None, reply_to=None):
    """
    Construit le texte + HTML depuis `spec` puis envoie.
    Si le HTML ne peut pas être construit, l'e-mail part quand même en texte brut.
    """
    try:
        text, html = _build_email(**spec)
    except Exception:
        logger.exception("Construction du HTML impossible pour '%s' : envoi en texte brut", subject)
        text, html = _plain_fallback(spec), None
    return _safe_send_mail(
        subject, text, recipients,
        from_email=from_email or _get_noreply_sender(),
        reply_to=reply_to,
        html_message=html,
    )


def _never_break(func):
    """
    Garde-fou : une notification ne doit JAMAIS faire planter le site.
    Toute erreur inattendue (donnée manquante, attribut absent...) est écrite dans
    les logs ('notifications') et la fonction retourne 0.
    """
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except Exception:
            logger.exception("Erreur inattendue dans %s : e-mail non envoyé", func.__name__)
            return 0
    return wrapper


# --------------------------------------------------------------------------- #
# Notifications
# --------------------------------------------------------------------------- #

@_never_break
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

    code = _student_code(pairing)
    subject = f"[JeMentore] Nouveau mot dans le carnet de liaison ({code})"
    spec = dict(
        greeting="Bonjour,",
        intro=[f"Un nouveau message a été publié dans le carnet de liaison du binôme {code} ({pairing.subject.name})."],
        details=[("Auteur", f"{author_name} ({author_role})"), ("Date", _fmt_dt(note.created_at))],
        cta=("Lire le message dans mon espace sécurisé", _url('/dashboard')),
        outro=["Pour votre sécurité, le contenu des échanges n'est visible que depuis votre espace. "
               "Protection des mineurs : ne partagez jamais vos coordonnées personnelles directes."],
        preheader="Un nouveau message vous attend dans votre espace sécurisé.",
    )
    return _send(subject, list(recipients), spec)


@_never_break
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
        intro=["Nous avons le plaisir de vous informer qu'un binôme d'accompagnement scolaire a été validé "
               "par la coordination pédagogique."],
        details=[
            ("Élève", f"{student.full_name} ({student.anonymous_code}) — Classe : {student.grade}"),
            ("Établissement & lieu", f"{student.school_name + ' — ' if student.school_name else ''}{student.city} ({student.get_island_display()})"),
            ("Parent / Responsable", parent_summary),
            ("Tuteur bénévole", volunteer_name),
            ("Matière principale", pairing.subject.name),
            ("Rythme convenu", pairing.weekly_frequency),
        ],
        cta=("Ouvrir le carnet de liaison", _url('/dashboard')),
        outro=["Rappel déontologique : conformément à notre charte de protection des mineurs, les échanges "
               "et bilans restent tracés sur la plateforme."],
        signature="La Coordination Pédagogique — JeMentore",
        preheader="Votre binôme d'accompagnement est constitué.",
    )
    return _send(subject, recipients, spec)


@_never_break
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

    code = _student_code(pairing)
    date_str = _fmt_dt(session.scheduled_start)
    session_format = session.get_format_display() if hasattr(session, 'get_format_display') else session.format
    objectives = session.objectives or "Révisions et exercices d'application"

    subject = f"[JeMentore] Séance de soutien planifiée le {date_str} ({session.subject.name})"
    spec = dict(
        greeting="Bonjour,",
        intro=[f"Une séance d'accompagnement scolaire a été programmée pour l'élève {code}."],
        details=[
            ("Matière", session.subject.name),
            ("Date et heure", date_str),
            ("Format", session_format),
            ("Objectif", objectives),
        ],
        cta=("Ouvrir mon espace", _url('/dashboard')),
        outro=["En cas d'empêchement ou d'imprévu, merci de prévenir via le carnet de liaison.",
               "Bonne séance de travail !"],
        preheader=f"Séance le {date_str}.",
    )
    return _send(subject, recipients, spec)


@_never_break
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
            f"2. Vous pouvez aussi consulter les missions ouvertes : {_url('/missions')}",
        ],
        cta=("Accéder à mon espace bénévole", _url('/dashboard')),
        outro=["Bienvenue dans l'équipe !"],
        signature="La Coordination des Bénévoles — JeMentore",
        preheader="Votre candidature bénévole a été validée.",
    )
    return _send("[JeMentore] Votre candidature bénévole a été validée !", [user.email], spec)


@_never_break
def send_safeguarding_alert_notification(report):
    """Alerte confidentielle prioritaire au Référent Protection des Mineurs."""
    officer_email = _get_safeguarding_recipient()
    spec = dict(
        greeting="ALERTE DE PROTECTION DES MINEURS",
        intro=["Un nouveau signalement sensible vient d'être déposé sur le canal confidentiel sécurisé."],
        details=[
            ("Numéro de dossier", report.report_number),
            ("Niveau d'urgence", getattr(report, 'urgency', None) or 'ÉLEVÉ'),
            ("Date de transmission", _fmt_dt(report.created_at)),
            ("Type de fait", getattr(report, 'category', None) or 'Signalement de sauvegarde'),
        ],
        cta=("Accéder au dossier sécurisé", _url('/dashboard')),
        outro=["Ce message est strictement confidentiel."],
        signature="Cellule de Protection des Mineurs — JeMentore",
        footer="Message confidentiel — ne pas transférer.",
        preheader="Nouveau signalement confidentiel.",
    )
    return _send(f"[CONFIDENTIEL - Protection] Signalement {report.report_number}", [officer_email], spec)


@_never_break
def send_contact_message_notification(contact_msg):
    """
    Notifie l'équipe Contact (Reply-To = visiteur) et envoie un accusé de réception au visiteur.
    L'accusé ne répète PAS le message du visiteur.
    """
    contact_recipient = _get_contact_recipient()

    admin_spec = dict(
        greeting="Nouveau message reçu depuis le formulaire de contact de jementore.fr :",
        details=[
            ("Nom", contact_msg.name),
            ("E-mail", contact_msg.email),
            ("Téléphone / WhatsApp", contact_msg.phone or 'Non renseigné'),
            ("Objet", contact_msg.subject),
            ("Date", _fmt_dt(contact_msg.created_at)),
        ],
        quote=("Message", contact_msg.message),
        outro=[f"Vous pouvez répondre directement à cet e-mail pour contacter {contact_msg.name}."],
        signature="JeMentore",
        footer="Notification interne du formulaire de contact.",
        preheader=f"Message de {contact_msg.name}.",
    )
    sent = _send(
        f"[JeMentore - Contact] {contact_msg.subject}",
        [contact_recipient],
        admin_spec,
        from_email=_get_contact_sender(),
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
        _send("[JeMentore] Nous avons bien reçu votre message", [contact_msg.email], ack_spec)
    return sent


@_never_break
def send_registration_confirmation(user, token=None, expiry_hours=24, notify_admin=True):
    """Confirmation d'inscription avec lien à durée configurable + alerte optionnelle à l'équipe."""
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    role = getattr(user, 'role', '')
    confirm_url = _url(f"/confirmer-inscription?token={quote(str(token))}") if token else _url('/login')
    duration_label = _plural(expiry_hours, 'heure')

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
                cta=("Consulter le tableau de bord", _url('/dashboard')),
                footer="Notification interne.",
            )
            _send(f"[JeMentore - Coordination] Nouveau bénévole : {full_name}",
                  [_get_coordination_recipient()], admin_spec, reply_to=[user.email])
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
            _send(f"[JeMentore - Admin] Nouveau compte créé : {full_name} ({role})",
                  [_get_admin_recipient()], admin_spec)

    return _send(subject, [user.email], spec)


@_never_break
def send_mission_application_confirmation(application):
    """Confirmation au bénévole qui postule + alerte à la coordination / au porteur de mission."""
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
                ("Zone", _zone(mission)),
                ("Format", mission.get_format_display()),
                ("Engagement", mission.expected_commitment),
            ],
            cta=("Suivre mes candidatures", _url('/dashboard')),
            outro=["Votre message de motivation a été transmis à notre coordination pédagogique et au référent "
                   "de la mission.", "Merci pour votre engagement !"],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader=f"Candidature enregistrée : {mission.title}",
        )
        sent = _send(f"[JeMentore] Candidature enregistrée : {mission.title}", [volunteer.email], spec)

    coord_recipients = {_get_coordination_recipient()}
    if getattr(mission, 'contact_email', None):
        coord_recipients.add(mission.contact_email)

    coord_spec = dict(
        greeting=f"Nouvelle candidature reçue pour la mission « {mission.title} » :",
        details=[
            ("Bénévole", f"{volunteer_name} ({volunteer.email})"),
            ("Téléphone", getattr(volunteer, 'phone', '') or 'Non renseigné'),
        ],
        quote=("Motivation / disponibilités", application.motivation),
        cta=("Gérer les candidatures", _url('/dashboard')),
        footer="Notification interne.",
    )
    _send(
        f"[JeMentore - Coordination] Postulation : {volunteer_name} -> {mission.title}",
        list(coord_recipients),
        coord_spec,
        from_email=_get_contact_sender(),
        reply_to=[volunteer.email] if volunteer and volunteer.email else None,
    )
    return sent


@_never_break
def send_public_mission_confirmation(mission):
    """Confirmation de publication d'une mission + alerte à la coordination."""
    recipient = getattr(mission, 'contact_email', '') or (mission.creator.email if mission.creator else '')
    sent = 0
    if recipient:
        spec = dict(
            greeting=f"Bonjour {mission.published_by},",
            intro=[f"Votre mission « {mission.title} » a bien été enregistrée et publiée sur JeMentore."],
            details=[
                ("Établissement / porteur", mission.organization_name),
                ("Matière", mission.subject.name if mission.subject else 'Général'),
                ("Niveau", mission.school_level),
                ("Zone", _zone(mission)),
            ],
            cta=("Consulter l'annonce en ligne", _url(f"/missions/{mission.id}")),
            outro=["Vous recevrez une notification dès qu'un bénévole postulera."],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader=f"Votre appel à bénévoles est publié : {mission.title}",
        )
        sent = _send(f"[JeMentore] Votre appel à bénévoles est publié : {mission.title}", [recipient], spec)

    coord_spec = dict(
        greeting=f"Nouvelle mission publiée par {mission.published_by} ({mission.organization_name}) :",
        cta=("Voir la mission", _url(f"/missions/{mission.id}")),
        footer="Notification interne.",
    )
    _send(
        f"[JeMentore - Coordination] Nouvelle mission publiée : {mission.title}",
        [_get_coordination_recipient()],
        coord_spec,
        reply_to=[recipient] if recipient else None,
    )
    return sent


@_never_break
def send_support_request_confirmation(support_request):
    """Confirmation de demande d'accompagnement + alerte anonyme à la coordination."""
    student = support_request.student
    parent = support_request.requested_by
    subjects_list = ", ".join(s.name for s in support_request.subjects.all()) or "À préciser"

    sent = 0
    if parent and parent.email:
        parent_name = parent.get_full_name() or parent.username
        spec = dict(
            greeting=f"Bonjour {parent_name},",
            intro=[f"Nous avons bien enregistré votre demande d'accompagnement scolaire gratuit pour {student.full_name}.",
                   "Récapitulatif de votre dossier :"],
            details=[
                ("Élève", f"{student.full_name}"),
                ("Référence dossier", student.anonymous_code),
                ("Classe", f"{student.grade} ({student.get_school_level_display()})"),
                ("Établissement", student.school_name or "Non précisé"),
                ("Matières demandées", subjects_list),
                ("Format souhaité", support_request.get_format_preference_display()),
                ("Localisation", f"{student.city} ({student.get_island_display()})"),
            ],
            cta=("Suivre l'avancement du dossier", _url('/dashboard')),
            outro=["Notre coordination pédagogique analyse votre demande et vous attribue un tuteur bénévole "
                   "qualifié dans les meilleurs délais."],
            signature="L'équipe JeMentore (jementore.fr)",
            preheader="Votre demande d'accompagnement est enregistrée.",
        )
        sent = _send(f"[JeMentore] Demande d'accompagnement enregistrée — {student.full_name} ({student.anonymous_code})",
                     [parent.email], spec)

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
        cta=("Attribuer un tuteur", _url('/dashboard')),
        footer="Notification interne — Espace sécurisé JeMentore.",
    )
    _send(f"[JeMentore - Coordination] Nouvel élève : {student.full_name} ({student.grade})",
          [_get_coordination_recipient()], coord_spec)
    return sent


@_never_break
def send_donation_pledge_confirmation(donation):
    """Accusé de réception d'une promesse de don + notification à l'admin."""
    contact_email = _get_contact_recipient()
    sent = 0
    if donation.donor_email:
        spec = dict(
            greeting=f"Bonjour {donation.donor_name},",
            intro=["Nous vous remercions chaleureusement pour votre promesse de soutien en faveur des élèves "
                   "accompagnés par JeMentore.", "Récapitulatif :"],
            details=[
                ("Montant / nature", f"{donation.amount} {donation.currency}"),
                ("Affectation souhaitée", donation.allocation),
            ],
            outro=[f"Notre équipe va vous recontacter très prochainement depuis {contact_email} avec les "
                   f"modalités pratiques."],
            signature="Avec toute notre gratitude, l'équipe JeMentore",
            footer="E-mail automatique, merci de ne pas répondre directement.",
            preheader="Merci pour votre promesse de don.",
        )
        sent = _send("[JeMentore] Merci pour votre promesse de don", [donation.donor_email], spec)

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
    _send(
        f"[JeMentore - Admin / Don] Promesse de {donation.donor_name} ({donation.amount} {donation.currency})",
        [_get_admin_recipient()],
        admin_spec,
        from_email=_get_contact_sender(),
        reply_to=[donation.donor_email] if donation.donor_email else None,
    )
    return sent


@_never_break
def send_tech_alert(title: str, details: str):
    """Alerte dédiée à l'équipe technique (EMAIL_TO_TECH)."""
    spec = dict(
        greeting="Alerte technique de la plateforme jementore.fr :",
        quote=("Détails", details),
        signature="JeMentore — Technique",
        footer="Notification interne.",
    )
    return _send(f"[JeMentore - Technique] {title}", [_get_tech_recipient()], spec)


@_never_break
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
            f"Voici votre code de sécurité à usage unique (valable {_plural(expiry_minutes, 'minute')}) :",
        ],
        big_code=str(otp_code),
        details=[("Appareil / navigateur", device_line), ("Adresse IP", ip_address or 'Inconnue')],
        outro=[f"Si vous n'êtes pas à l'origine de cette connexion, ignorez cet e-mail et contactez "
               f"immédiatement {_get_contact_recipient()} afin de changer votre mot de passe.",
               "Ne communiquez jamais ce code, même à quelqu'un qui se présente comme membre de l'équipe."],
        signature="L'équipe JeMentore (jementore.fr)",
        footer="E-mail automatique, merci de ne pas répondre directement.",
        preheader="Votre code de vérification JeMentore.",
    )
    return _send("[JeMentore] Votre code de vérification", [user.email], spec)


@_never_break
def send_password_reset_email(user, token: str, expiry_minutes: int = 60):
    """Lien sécurisé de réinitialisation du mot de passe."""
    if not user or not user.email:
        return 0

    full_name = user.get_full_name() or user.username
    reset_url = _url(f"/reinitialiser-mot-de-passe?token={quote(str(token))}")
    spec = dict(
        greeting=f"Bonjour {full_name},",
        intro=[
            "Vous avez demandé à réinitialiser le mot de passe de votre compte JeMentore.",
            f"Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe "
            f"(lien valable {_plural(expiry_minutes, 'minute')}).",
        ],
        cta=("Choisir un nouveau mot de passe", reset_url),
        outro=["Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe actuel "
               "reste inchangé."],
        signature="L'équipe JeMentore (jementore.fr)",
        preheader="Réinitialisation de votre mot de passe.",
    )
    return _send("[JeMentore] Réinitialisation de votre mot de passe", [user.email], spec)


@_never_break
def send_maintenance_status_notification(
    maintenance_mode: bool,
    message: str = '',
    estimated_duration: str = '',
) -> int:
    """
    Informe les utilisateurs actifs (en BCC par lots) de la mise en maintenance
    ou de la remise en ligne de la plateforme. Retourne le nombre de destinataires notifiés.
    """
    from django.contrib.auth import get_user_model

    User = get_user_model()
    raw_emails = (
        User.objects.filter(is_active=True)
        .exclude(email='')
        .values_list('email', flat=True)
    )
    recipients = sorted({e.strip().lower() for e in raw_emails if e and '@' in e})
    if not recipients:
        return 0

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
            cta=("Accéder à JeMentore", _url('/')),
            outro=["Merci pour votre patience. À très bientôt sur la plateforme !"],
            signature="L'équipe JeMentore (jementore.fr)",
            footer="E-mail d'information envoyé aux membres JeMentore.",
            preheader="La plateforme JeMentore est de nouveau en ligne.",
        )

    try:
        text, html = _build_email(**spec)
    except Exception:
        logger.exception("Construction du HTML impossible pour '%s' : envoi en texte brut", subject)
        text, html = _plain_fallback(spec), None

    sender = _get_noreply_sender()
    pure_sender = _extract_pure_email(sender)
    clean_subj = _clean_subject(subject)
    notified = 0
    batch_size = 50

    for i in range(0, len(recipients), batch_size):
        batch = recipients[i : i + batch_size]
        try:
            email_msg = EmailMultiAlternatives(
                subject=clean_subj,
                body=text,
                from_email=sender,
                to=[pure_sender],
                bcc=batch,
            )
            _attach_html_with_logo(email_msg, html)
            email_msg.send(fail_silently=False)
            notified += len(batch)
        except Exception as exc:
            logger.error("Erreur d'envoi notification maintenance (lot %s) : %s", i, exc)

    logger.info("Notification maintenance (%s) envoyée à %d utilisateur(s).", maintenance_mode, notified)
    return notified


_CATEGORY_BANNER_META = {
    'BIRTHDAY': ('Joyeux anniversaire', '#FFB627', '#12355B'),
    'EVENT': ('Événement & Rencontre', '#0E7C86', '#FFFFFF'),
    'NEWSLETTER': ('Infolettre JeMentore', '#12355B', '#FFFFFF'),
    'THANKS': ('Remerciements solidaires', '#0E7C86', '#FFFFFF'),
    'ONBOARDING': ('Bienvenue sur JeMentore', '#FFB627', '#12355B'),
    'VOLUNTEER_CALL': ('Appel à bénévoles', '#F26B4F', '#FFFFFF'),
    'PARTNER': ('Partenariats & Institutions', '#12355B', '#FFFFFF'),
    'CUSTOM': ('Communication officielle', '#12355B', '#FFFFFF'),
}


def _personalize_email_tokens(raw_text: str, first_name: str = '', last_name: str = '') -> str:
    """Remplace les variables {prenom}, {nom}, {nom_complet} proprement."""
    fn = (first_name or '').strip()
    ln = (last_name or '').strip()
    full = f'{fn} {ln}'.strip() or 'cher membre'
    return (
        str(raw_text or '')
        .replace('{prenom}', fn or 'cher membre')
        .replace('{nom}', ln or '')
        .replace('{nom_complet}', full)
        .replace('  ,', ',')
        .replace(' ,', ',')
    )


def _split_paragraphs(raw_text: str) -> list[str]:
    text = (raw_text or '').replace('\r\n', '\n').strip()
    if not text:
        return []
    blocks = [part.strip() for part in text.split('\n\n') if part.strip()]
    return blocks or [text]


def _parse_highlight_items(raw_items: str) -> list[tuple[str, str]]:
    parsed: list[tuple[str, str]] = []
    for raw_line in (raw_items or '').splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if ':' in line:
            label, val = line.split(':', 1)
            parsed.append((label.strip(), val.strip()))
        else:
            parsed.append(('Info', line))
    return parsed


def build_cms_campaign_content(
    campaign_data: dict,
    *,
    first_name: str = '',
    last_name: str = '',
    for_browser_preview: bool = False,
) -> tuple[str, str, str]:
    """
    Construit (subject, text, html) pour une campagne CMS multi-catégories
    en réutilisant l'habillage JeMentore et le logo du site.
    """
    category = campaign_data.get('category', 'CUSTOM')
    badge_label, badge_bg, badge_fg = _CATEGORY_BANNER_META.get(
        category,
        _CATEGORY_BANNER_META['CUSTOM'],
    )

    subject = _clean_subject(
        _personalize_email_tokens(campaign_data.get('subject') or 'Communication JeMentore', first_name, last_name)
    )
    preheader = _personalize_email_tokens(campaign_data.get('preheader') or subject, first_name, last_name)
    greeting = _personalize_email_tokens(campaign_data.get('greeting') or 'Bonjour,', first_name, last_name)
    intro_raw = _personalize_email_tokens(campaign_data.get('intro_body') or '', first_name, last_name)
    outro_raw = _personalize_email_tokens(campaign_data.get('outro_body') or '', first_name, last_name)
    highlights_raw = _personalize_email_tokens(campaign_data.get('highlight_items') or '', first_name, last_name)
    signature = _personalize_email_tokens(
        campaign_data.get('signature') or "L'équipe JeMentore (jementore.fr)",
        first_name,
        last_name,
    )

    cta_label = (campaign_data.get('cta_label') or '').strip()
    cta_url_raw = (campaign_data.get('cta_url') or '').strip()
    cta = None
    if cta_label and cta_url_raw:
        resolved_url = cta_url_raw if cta_url_raw.startswith(('http://', 'https://')) else _url(
            cta_url_raw if cta_url_raw.startswith('/') else f'/{cta_url_raw}'
        )
        cta = (cta_label, resolved_url)

    spec = dict(
        greeting=greeting,
        intro=_split_paragraphs(intro_raw),
        details=_parse_highlight_items(highlights_raw),
        cta=cta,
        outro=_split_paragraphs(outro_raw),
        signature=signature,
        preheader=preheader,
    )
    text, html = _build_email(**spec)

    # Injection d'un badge de catégorie sobre en haut du corps HTML
    badge_html = (
        f'<div style="margin:0 0 18px 0;">'
        f'<span style="display:inline-block;padding:5px 12px;border-radius:999px;'
        f'background:{badge_bg};color:{badge_fg};font-size:11px;font-weight:700;'
        f'letter-spacing:0.8px;text-transform:uppercase;">{escape(badge_label)}</span></div>'
    )
    html = html.replace('<tr><td style="padding:28px 32px;">\n', f'<tr><td style="padding:28px 32px;">\n{badge_html}\n', 1)

    if for_browser_preview:
        html = html.replace(f'cid:{INLINE_LOGO_CID}', '/logo.png')

    return subject, text, html


def send_cms_campaign_emails(campaign_data: dict, recipients: list[dict], *, is_test: bool = False) -> int:
    """
    Envoie une campagne e-mail CMS personnalisée par destinataire avec logo JeMentore intégré.
    `recipients` est une liste de dicts : {'email': ..., 'first_name': ..., 'last_name': ...}.
    """
    if not recipients:
        return 0

    sender = _get_contact_sender()
    sent_count = 0
    seen_emails: set[str] = set()

    for rec in recipients:
        raw_email = (rec.get('email') or '').strip().lower()
        if not raw_email or '@' not in raw_email or raw_email in seen_emails:
            continue
        seen_emails.add(raw_email)

        subject, text, html = build_cms_campaign_content(
            campaign_data,
            first_name=rec.get('first_name') or '',
            last_name=rec.get('last_name') or '',
            for_browser_preview=False,
        )
        if is_test and not subject.startswith('[TEST]'):
            subject = _clean_subject(f'[TEST] {subject}')

        if _safe_send_mail(
            subject,
            text,
            [raw_email],
            from_email=sender,
            html_message=html,
        ):
            sent_count += 1

    return sent_count


@_never_break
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
            f"Saisissez le code ci-dessous dans votre espace Profil pour activer {new_value} (valable {_plural(expiry_minutes, 'minute')}) :",
        ]
        details = [
            ("Ancienne adresse", user.email),
            ("Nouvelle adresse demandée", new_value),
        ]
        outro = [
            f"Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre adresse actuelle ({user.email}) reste inchangée.",
        ]
    else:
        subject = "[JeMentore] Confirmez votre nouveau numéro de téléphone"
        intro = [
            "Vous avez demandé à modifier votre numéro de téléphone / WhatsApp sur JeMentore.",
            f"Saisissez le code ci-dessous dans votre espace Profil pour valider le nouveau numéro (valable {_plural(expiry_minutes, 'minute')}) :",
        ]
        details = [
            ("Numéro actuel", user.phone or "Aucun numéro enregistré"),
            ("Nouveau numéro demandé", new_value),
        ]
        outro = [
            f"Si vous n'êtes pas à l'origine de cette demande, changez votre mot de passe ou contactez {_get_contact_recipient()}.",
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
    return _send(subject, [recipient], spec)


@_never_break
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
            f"Si vous n'êtes pas à l'origine de ce changement, contactez immédiatement {_get_contact_recipient()}.",
        ],
        signature="L'équipe JeMentore (jementore.fr)",
        preheader=f"Mise à jour de votre {label} JeMentore.",
    )
    return _send(f"[JeMentore] Mise à jour de votre {label}", [previous_email], spec)
