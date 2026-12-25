"""
Classes de limitation de débit (rate limiting) DRF adaptées aux endpoints mixtes lecture/écriture.
"""
from rest_framework.throttling import ScopedRateThrottle


class WriteOnlyScopedRateThrottle(ScopedRateThrottle):
    """Applique un quota dédié uniquement aux requêtes d'écriture (POST/PUT/PATCH/DELETE)."""

    def allow_request(self, request, view):
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return True
        return super().allow_request(request, view)
