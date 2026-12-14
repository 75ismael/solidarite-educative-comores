from pathlib import Path
from django.conf import settings
from django.http import JsonResponse
from rest_framework_simplejwt.authentication import JWTAuthentication


class MaintenanceMiddleware:
    """
    Bloque les appels API publics avec HTTP 503 lorsque le mode maintenance est activé
    (via la base SiteStatus ou un fichier drapeau maintenance.flag à la racine du projet).
    Les administrateurs, coordinateurs, l'auth, l'endpoint /api/cms/status/ et le canal de
    signalement restent accessibles à tout moment.
    """
    ALLOWED_PREFIXES = (
        '/admin/',
        '/static/',
        '/media/',
        '/api/auth/',
        '/api/cms/status/',
        '/api/safeguarding/',
        '/api/admin-dashboard/',
    )

    def __init__(self, get_response):
        self.get_response = get_response
        self.jwt_auth = JWTAuthentication()

    def _is_maintenance_active(self) -> bool:
        flag_path = Path(settings.BASE_DIR).parent / 'maintenance.flag'
        if flag_path.exists():
            return True
        try:
            from apps.cms.models import SiteStatus
            return SiteStatus.get_solo().maintenance_mode
        except Exception:
            return False

    def _is_privileged_user(self, request) -> bool:
        user = getattr(request, 'user', None)
        if user and getattr(user, 'is_authenticated', False):
            if getattr(user, 'role', '') in ('TECH', 'ADMIN') or getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
                return True
        # Vérification JWT Bearer pour les appels API DRF
        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        if auth_header.startswith('Bearer '):
            try:
                auth_result = self.jwt_auth.authenticate(request)
                if auth_result is not None:
                    jwt_user, _ = auth_result
                    if getattr(jwt_user, 'role', '') in ('TECH', 'ADMIN') or getattr(jwt_user, 'is_staff', False) or getattr(jwt_user, 'is_superuser', False):
                        return True
            except Exception:
                pass
        return False

    def __call__(self, request):
        path = request.path_info or request.path
        if path.startswith('/api/') and not path.startswith(self.ALLOWED_PREFIXES):
            if self._is_maintenance_active() and not self._is_privileged_user(request):
                return JsonResponse(
                    {
                        'detail': 'Plateforme temporairement en maintenance.',
                        'maintenance_mode': True,
                    },
                    status=503,
                )
        return self.get_response(request)
