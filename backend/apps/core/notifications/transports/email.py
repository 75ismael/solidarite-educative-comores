"""
Transport e-mail (Django EmailMultiAlternatives + logo JeMentore inline en CID).
"""
from __future__ import annotations

from email.mime.image import MIMEImage
import logging

from django.core.mail import EmailMultiAlternatives

from ..config import (
    INLINE_LOGO_CID,
    extract_pure_email,
    find_local_logo_path,
    get_noreply_sender,
)
from ..formatting import clean_subject
from ..rendering import build_email_bodies, build_plain_fallback

logger = logging.getLogger('notifications')


def mask_email(address: str) -> str:
    """Masque partiellement une adresse e-mail pour éviter l'exposition PII dans les journaux."""
    raw = (address or '').strip()
    if '@' not in raw:
        return '***'
    local, domain = raw.split('@', 1)
    if len(local) <= 1:
        masked_local = '*'
    elif len(local) == 2:
        masked_local = f'{local[0]}*'
    else:
        masked_local = f'{local[0]}***{local[-1]}'
    return f'{masked_local}@{domain}'


def _mask_recipients(recipients) -> list[str]:
    return [mask_email(r) for r in recipients]


def attach_html_with_logo(email_msg: EmailMultiAlternatives, html_message: str | None) -> None:
    """Attache la version HTML et embarque le logo du site en CID si disponible."""
    if not html_message:
        return
    email_msg.attach_alternative(html_message, 'text/html')
    logo_path = find_local_logo_path()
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


def send_email_message(
    subject,
    message: str,
    recipient_list,
    *,
    from_email=None,
    reply_to=None,
    html_message: str | None = None,
) -> int:
    """
    Envoi d'e-mail (texte + HTML) qui n'interrompt jamais l'application en cas d'erreur réseau.
    """
    if not recipient_list:
        return 0

    valid_recipients = [
        r
        for r in recipient_list
        if r and '@' in r and not r.strip().lower().endswith('.local')
    ]
    if not valid_recipients:
        return 0

    sender = from_email or get_noreply_sender()
    cleaned_subject = clean_subject(subject)

    try:
        email = EmailMultiAlternatives(
            subject=cleaned_subject,
            body=message,
            from_email=sender,
            to=valid_recipients,
            reply_to=reply_to or None,
        )
        attach_html_with_logo(email, html_message)
        sent = email.send(fail_silently=False)
        logger.info(
            "Notification e-mail envoyée de '%s' vers %s : '%s'",
            extract_pure_email(sender),
            _mask_recipients(valid_recipients),
            cleaned_subject,
        )
        return sent
    except Exception as exc:
        logger.error(
            "Erreur d'envoi d'e-mail de '%s' vers %s : %s",
            extract_pure_email(sender),
            _mask_recipients(valid_recipients),
            exc,
        )
        return 0


def send_templated_email(
    subject: str,
    recipients,
    spec: dict,
    *,
    from_email=None,
    reply_to=None,
) -> int:
    """
    Construit le texte + HTML depuis `spec` puis envoie l'e-mail.
    Si le HTML ne peut pas être construit, l'e-mail part quand même en texte brut.
    """
    try:
        text, html = build_email_bodies(**spec)
    except Exception:
        logger.exception("Construction du HTML impossible pour '%s' : envoi en texte brut", subject)
        text, html = build_plain_fallback(spec), None
    return send_email_message(
        subject,
        text,
        recipients,
        from_email=from_email or get_noreply_sender(),
        reply_to=reply_to,
        html_message=html,
    )


def send_bcc_batch_email(
    subject: str,
    recipients: list[str],
    spec: dict,
    *,
    from_email=None,
    batch_size: int = 50,
) -> int:
    """Envoie un message identique en BCC par lots pour les communications globales."""
    if not recipients:
        return 0

    try:
        text, html = build_email_bodies(**spec)
    except Exception:
        logger.exception("Construction du HTML impossible pour '%s' : envoi en texte brut", subject)
        text, html = build_plain_fallback(spec), None

    sender = from_email or get_noreply_sender()
    pure_sender = extract_pure_email(sender)
    cleaned_subject = clean_subject(subject)
    notified = 0

    for i in range(0, len(recipients), batch_size):
        batch = recipients[i : i + batch_size]
        try:
            email_msg = EmailMultiAlternatives(
                subject=cleaned_subject,
                body=text,
                from_email=sender,
                to=[pure_sender],
                bcc=batch,
            )
            attach_html_with_logo(email_msg, html)
            email_msg.send(fail_silently=False)
            notified += len(batch)
        except Exception as exc:
            logger.error("Erreur d'envoi e-mail en lot (offset %s) : %s", i, exc)

    return notified
