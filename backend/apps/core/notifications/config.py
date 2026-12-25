"""
Configuration centralisée des notifications (e-mail & OCI Notifications).
"""
from __future__ import annotations

from pathlib import Path

from django.conf import settings

INLINE_LOGO_CID = 'jementore-logo@jementore.fr'

OCI_CHANNEL_SETTING_MAP = {
    'tech': 'OCI_TOPIC_TECH_OCID',
    'safeguarding': 'OCI_TOPIC_SAFEGUARDING_OCID',
    'coordination': 'OCI_TOPIC_COORDINATION_OCID',
    'admin': 'OCI_TOPIC_ADMIN_OCID',
}


def get_site_url() -> str:
    return getattr(settings, 'SITE_URL', 'https://jementore.fr').rstrip('/')


def build_site_url(path: str = '') -> str:
    return f"{get_site_url()}{path}"


def get_brand_color() -> str:
    return getattr(settings, 'EMAIL_BRAND_COLOR', '#12355B')


def get_accent_color() -> str:
    return getattr(settings, 'EMAIL_ACCENT_COLOR', '#FFB627')


def get_teal_color() -> str:
    return getattr(settings, 'EMAIL_TEAL_COLOR', '#0E7C86')


def get_logo_url() -> str:
    return getattr(settings, 'EMAIL_LOGO_URL', build_site_url('/logo.png'))


def find_local_logo_path() -> Path | None:
    """Localise le fichier logo.png du site pour l'embarquer en pièce jointe inline (CID)."""
    if not getattr(settings, 'EMAIL_INLINE_LOGO', True):
        return None
    base_dir = Path(getattr(settings, 'BASE_DIR', Path(__file__).resolve().parents[3]))
    candidates = [
        base_dir.parent / 'frontend' / 'public' / 'logo.png',
        base_dir.parent / 'frontend' / 'dist' / 'logo.png',
        base_dir / 'static' / 'logo.png',
    ]
    for path in candidates:
        if path.is_file():
            return path
    return None


def get_logo_img_src() -> str:
    return f'cid:{INLINE_LOGO_CID}' if find_local_logo_path() is not None else get_logo_url()


def extract_pure_email(value: str, fallback: str = 'contact@jementore.fr') -> str:
    if not value:
        return fallback
    if '<' in value and '>' in value:
        return value.split('<', 1)[1].split('>', 1)[0].strip()
    return value.strip()


def get_noreply_sender() -> str:
    return getattr(settings, 'EMAIL_FROM_NOREPLY', '') or getattr(
        settings, 'DEFAULT_FROM_EMAIL', 'contact@jementore.fr'
    )


def get_contact_sender() -> str:
    return getattr(settings, 'EMAIL_FROM_CONTACT', '') or getattr(
        settings, 'DEFAULT_FROM_EMAIL', 'contact@jementore.fr'
    )


def get_contact_recipient() -> str:
    return extract_pure_email(
        getattr(settings, 'EMAIL_TO_CONTACT', '') or getattr(settings, 'DEFAULT_FROM_EMAIL', 'contact@jementore.fr')
    )


def get_coordination_recipient() -> str:
    return extract_pure_email(getattr(settings, 'EMAIL_TO_COORDINATION', '') or get_contact_recipient())


def get_admin_recipient() -> str:
    return extract_pure_email(getattr(settings, 'EMAIL_TO_ADMIN', '') or get_contact_recipient())


def get_tech_recipient() -> str:
    return extract_pure_email(getattr(settings, 'EMAIL_TO_TECH', '') or get_admin_recipient())


def get_safeguarding_recipient() -> str:
    return extract_pure_email(getattr(settings, 'SAFEGUARDING_OFFICER_EMAIL', '') or get_admin_recipient())


# --------------------------------------------------------------------------- #
# Configuration OCI Notifications (ONS)
# --------------------------------------------------------------------------- #

def is_oci_notifications_enabled() -> bool:
    return bool(getattr(settings, 'OCI_NOTIFICATIONS_ENABLED', False))


def get_oci_auth_config() -> dict:
    """
    Construit le dictionnaire de configuration attendu par le SDK Python `oci`.
    Supporte soit un chemin vers la clé privée (`OCI_PRIVATE_KEY_PATH`),
    soit le contenu PEM inline (`OCI_PRIVATE_KEY_CONTENT`).
    """
    cfg = {
        'user': getattr(settings, 'OCI_USER_OCID', ''),
        'fingerprint': getattr(settings, 'OCI_FINGERPRINT', ''),
        'tenancy': getattr(settings, 'OCI_TENANCY_OCID', ''),
        'region': getattr(settings, 'OCI_REGION', 'eu-paris-1'),
    }
    key_file = getattr(settings, 'OCI_PRIVATE_KEY_PATH', '')
    key_content = getattr(settings, 'OCI_PRIVATE_KEY_CONTENT', '')
    if key_file:
        cfg['key_file'] = key_file
    elif key_content:
        cfg['key_content'] = key_content.replace('\\n', '\n')

    pass_phrase = getattr(settings, 'OCI_KEY_PASS_PHRASE', '')
    if pass_phrase:
        cfg['pass_phrase'] = pass_phrase
    return cfg


def get_oci_topic_ocid(channel: str) -> str:
    """Retourne l'OCID du topic ONS associé au canal, ou le topic par défaut."""
    setting_name = OCI_CHANNEL_SETTING_MAP.get((channel or '').lower())
    if setting_name:
        topic_id = (getattr(settings, setting_name, '') or '').strip()
        if topic_id:
            return topic_id
    return (getattr(settings, 'OCI_TOPIC_DEFAULT_OCID', '') or '').strip()
