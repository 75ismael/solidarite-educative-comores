"""
Point d'entrée du système de notifications JeMentore (E-mail SMTP + OCI Notifications ONS).
"""
from .config import INLINE_LOGO_CID
from .dispatcher import notify_internal
from .domains import (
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
from .rendering import build_cms_campaign_content, build_email_bodies
from .transports.oci_ons import publish_oci_notification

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
