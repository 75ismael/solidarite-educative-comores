"""
Envoi des campagnes e-mail CMS personnalisées.
"""
from __future__ import annotations

from ..config import get_contact_sender
from ..formatting import clean_subject
from ..rendering import build_cms_campaign_content
from ..transports.email import send_email_message


def send_cms_campaign_emails(campaign_data: dict, recipients: list[dict], *, is_test: bool = False) -> int:
    """
    Envoie une campagne e-mail CMS personnalisée par destinataire avec logo JeMentore intégré.
    `recipients` est une liste de dicts : {'email': ..., 'first_name': ..., 'last_name': ...}.
    """
    if not recipients:
        return 0

    sender = get_contact_sender()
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
            subject = clean_subject(f'[TEST] {subject}')

        if send_email_message(
            subject,
            text,
            [raw_email],
            from_email=sender,
            html_message=html,
        ):
            sent_count += 1

    return sent_count
