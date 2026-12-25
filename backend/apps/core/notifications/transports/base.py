"""
Utilitaires communs de résilience pour les canaux de notification.
"""
from __future__ import annotations

import functools
import logging

logger = logging.getLogger('notifications')


def never_break(func):
    """
    Garde-fou : une notification ne doit JAMAIS faire planter le site.
    Toute erreur inattendue (donnée manquante, attribut absent, réseau...) est écrite
    dans les logs ('notifications') et la fonction retourne 0.
    """
    @functools.wraps(func)
    def wrapper(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except Exception:
            logger.exception("Erreur inattendue dans %s : notification non envoyée", func.__name__)
            return 0
    return wrapper
