"""
Orchestrateur multi-canal pour les notifications internes (SMTP + OCI ONS).
"""
from __future__ import annotations

from .rendering import build_plain_fallback
from .transports.email import send_templated_email
from .transports.oci_ons import publish_oci_notification


def notify_internal(
    channel: str,
    *,
    subject: str,
    recipient_emails: list[str],
    spec: dict,
    from_email=None,
    reply_to=None,
    oci_title: str | None = None,
    oci_body: str | None = None,
) -> int:
    """
    Envoie une notification interne via e-mail SMTP ET la publie sur le topic OCI ONS
    associé au canal (`tech`, `safeguarding`, `coordination`, `admin`) si activé.
    """
    email_sent = send_templated_email(
        subject,
        recipient_emails,
        spec,
        from_email=from_email,
        reply_to=reply_to,
    )
    publish_oci_notification(
        channel=channel,
        title=oci_title or subject,
        body=oci_body or build_plain_fallback(spec),
    )
    return email_sent
