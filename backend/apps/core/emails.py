"""
Façade rétrocompatible des notifications JeMentore.

L'implémentation est organisée par responsabilités dans `apps/core/notifications/` :
- `config.py`        : réglages SMTP, branding, adresses et topics OCI
- `formatting.py`    : formatage pur (sujets, dates, zones, codes)
- `rendering.py`     : rendu texte + HTML (logo CID, OTP, campagnes CMS)
- `transports/`      : transport e-mail (`email.py`) et Oracle Cloud Notifications (`oci_ons.py`)
- `dispatcher.py`    : orchestration interne multi-canal (SMTP + OCI ONS)
- `domains/`         : cas d'usage métier (`accounts`, `pedagogy`, `volunteering`, `safeguarding`, `operations`, `campaigns`)
"""
from .notifications import (
    INLINE_LOGO_CID,
    build_cms_campaign_content,
    build_email_bodies,
    notify_internal,
    publish_oci_notification,
    send_cms_campaign_emails,
    send_contact_change_code_email,
    send_contact_changed_notice_email,
    send_contact_message_notification,
    send_donation_pledge_confirmation,
    send_liaison_note_notification,
    send_login_otp_email,
    send_maintenance_status_notification,
    send_mission_application_confirmation,
    send_pairing_welcome_notification,
    send_password_reset_email,
    send_post_session_evaluation_reminder_email,
    send_public_mission_confirmation,
    send_registration_confirmation,
    send_safeguarding_alert_notification,
    send_session_feedback_admin_alert,
    send_session_scheduled_notification,
    send_session_today_reminder_email,
    send_support_request_confirmation,
    send_tech_alert,
    send_volunteer_verified_notification,
)

__all__ = [
    'INLINE_LOGO_CID',
    'build_cms_campaign_content',
    'build_email_bodies',
    'notify_internal',
    'publish_oci_notification',
    'send_cms_campaign_emails',
    'send_contact_change_code_email',
    'send_contact_changed_notice_email',
    'send_contact_message_notification',
    'send_donation_pledge_confirmation',
    'send_liaison_note_notification',
    'send_login_otp_email',
    'send_maintenance_status_notification',
    'send_mission_application_confirmation',
    'send_pairing_welcome_notification',
    'send_password_reset_email',
    'send_post_session_evaluation_reminder_email',
    'send_public_mission_confirmation',
    'send_registration_confirmation',
    'send_safeguarding_alert_notification',
    'send_session_feedback_admin_alert',
    'send_session_scheduled_notification',
    'send_session_today_reminder_email',
    'send_support_request_confirmation',
    'send_tech_alert',
    'send_volunteer_verified_notification',
]
