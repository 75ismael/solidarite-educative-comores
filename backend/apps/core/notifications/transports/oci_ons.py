"""
Transport Oracle Cloud Infrastructure Notifications (ONS).

Publie des alertes structurées vers des topics OCI (tech, safeguarding,
coordination, admin) via l'authentification par clé API (`oci` SDK).
"""
from __future__ import annotations

import logging

from ..config import (
    get_oci_auth_config,
    get_oci_topic_ocid,
    is_oci_notifications_enabled,
)
from ..formatting import clean_subject

logger = logging.getLogger('notifications')


def _has_complete_auth_config(cfg: dict) -> bool:
    has_key = bool(cfg.get('key_file') or cfg.get('key_content'))
    return bool(
        cfg.get('user')
        and cfg.get('fingerprint')
        and cfg.get('tenancy')
        and cfg.get('region')
        and has_key
    )


def _create_ons_client(auth_config: dict):
    """Instancie le client OCI NotificationDataPlaneClient après validation de config."""
    import oci  # Import paresseux pour ne pas bloquer l'app si le SDK n'est pas installé

    oci.config.validate_config(auth_config)
    return oci.ons.NotificationDataPlaneClient(auth_config)


def publish_oci_notification(
    channel: str,
    title: str,
    body: str,
    *,
    topic_ocid: str | None = None,
    client=None,
) -> bool:
    """
    Publie un message vers le topic OCI ONS correspondant à `channel`.

    Ne lève jamais d'exception : retourne True si publié, False si désactivé,
    non configuré ou en erreur.
    """
    if not is_oci_notifications_enabled():
        return False

    resolved_topic = (topic_ocid or get_oci_topic_ocid(channel)).strip()
    if not resolved_topic:
        logger.debug("OCI Notification ignorée pour le canal '%s' : aucun topic OCID configuré.", channel)
        return False

    if client is None:
        auth_config = get_oci_auth_config()
        if not _has_complete_auth_config(auth_config):
            logger.warning(
                "OCI Notification activée mais configuration d'authentification incomplète (canal='%s').",
                channel,
            )
            return False

    try:
        import oci
        from oci.ons.models import MessageDetails
    except ImportError:
        logger.warning(
            "Le package Python 'oci' n'est pas installé : publication OCI ONS ignorée (canal='%s').",
            channel,
        )
        return False

    try:
        ons_client = client or _create_ons_client(auth_config)
        clean_title = clean_subject(title, max_length=256)
        message_details = MessageDetails(
            title=clean_title,
            body=str(body or '').strip() or clean_title,
        )
        response = ons_client.publish_message(
            topic_id=resolved_topic,
            message_details=message_details,
        )
        message_id = getattr(getattr(response, 'data', None), 'message_id', None)
        logger.info(
            "Notification OCI ONS publiée sur le canal '%s' (topic=%s, message_id=%s) : '%s'",
            channel,
            resolved_topic,
            message_id,
            clean_title,
        )
        return True
    except Exception as exc:
        if getattr(exc, 'status', None) is not None and getattr(exc, 'code', None) is not None:
            logger.error(
                "Erreur service OCI ONS sur le canal '%s' (status=%s, code=%s) : %s",
                channel,
                getattr(exc, 'status', None),
                getattr(exc, 'code', None),
                getattr(exc, 'message', exc),
            )
        else:
            logger.error("Erreur inattendue lors de la publication OCI ONS (canal='%s') : %s", channel, exc)
        return False
