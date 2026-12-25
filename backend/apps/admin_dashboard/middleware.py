"""
Middleware de traçabilité globale : enregistre toutes les manipulations (écritures
API/Admin, connexions/OTP, consultations confidentielles Safeguarding et refus 403/429/5xx)
dans `AdminAuditLog` quel que soit le rôle (Admin, Tech, Coordinateur, Bénévole, Parent,
Financier, Protection ou Visiteur).
"""
from __future__ import annotations

import json
import re

from rest_framework_simplejwt.authentication import JWTAuthentication

from apps.core.notifications.transports.email import mask_email
from .services import record_admin_audit

WRITE_METHODS = {'POST', 'PUT', 'PATCH', 'DELETE'}
SENSITIVE_KEYS = {
    'password',
    'new_password',
    'old_password',
    'refresh',
    'access',
    'token',
    'otp_token',
    'challenge_token',
    'code',
    'details',
    'investigation_log',
    'message',
}
SAFE_VALUE_KEYS = {
    'role',
    'status',
    'verification_status',
    'admin_follow_up_status',
    'is_active',
    'is_verified',
    'is_published',
    'is_resolved',
    'is_association_member',
    'can_register_families',
    'send_welcome_notifications',
    'intake_channel',
    'maintenance_mode',
    'attendance',
    'action',
    'service',
    'field',
    'currency',
    'category',
}

NUMERIC_SEGMENT_RE = re.compile(r'^\d+$')
UUID_SEGMENT_RE = re.compile(r'^[0-9a-f-]{16,}$', re.IGNORECASE)


class PlatformAuditMiddleware:
    """Capture et persiste de manière sûre toutes les manipulations de la plateforme."""

    def __init__(self, get_response):
        self.get_response = get_response
        self.jwt_auth = JWTAuthentication()

    def _resolve_actor(self, request):
        forced = getattr(request, '_force_auth_user', None)
        if forced and getattr(forced, 'is_authenticated', False):
            return forced

        user = getattr(request, 'user', None)
        if user and getattr(user, 'is_authenticated', False):
            return user

        auth_header = request.META.get('HTTP_AUTHORIZATION', '')
        if auth_header.startswith('Bearer '):
            try:
                auth_result = self.jwt_auth.authenticate(request)
                if auth_result is not None:
                    return auth_result[0]
            except Exception:
                pass
        return None

    def _should_audit(self, path: str, method: str, status_code: int) -> bool:
        if path.startswith('/admin/jsi18n/'):
            return False
        if path.startswith('/admin/'):
            return method in WRITE_METHODS
        if not path.startswith('/api/'):
            return False

        # Éviter le bruit d'un simple check d'existence d'email sauf en cas d'abus (429)
        if path == '/api/auth/check-email/' and status_code < 400:
            return False

        if method in WRITE_METHODS:
            return True
        if path.startswith('/api/safeguarding/reports/') and status_code == 200:
            return True
        if status_code in (403, 429) or status_code >= 500:
            return True
        return False

    def _parse_json_body(self, raw_body: bytes) -> dict:
        if not raw_body:
            return {}
        try:
            parsed = json.loads(raw_body.decode('utf-8'))
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}

    def _parse_response_data(self, response) -> dict:
        data = getattr(response, 'data', None)
        if isinstance(data, dict):
            return data
        return {}

    def _resolve_action_and_target(
        self,
        path: str,
        method: str,
        status_code: int,
        req_data: dict,
        resp_data: dict,
    ) -> tuple[str, str]:
        verb = {
            'GET': 'read',
            'POST': 'create',
            'PUT': 'update',
            'PATCH': 'update',
            'DELETE': 'delete',
        }.get(method, method.lower())

        # Cas spéciaux d'authentification
        if path == '/api/auth/login/':
            if status_code >= 400:
                return 'auth.login_failed', mask_email(str(req_data.get('email') or ''))
            if resp_data.get('otp_required'):
                return 'auth.otp_challenge', mask_email(str(req_data.get('email') or ''))
            return 'auth.login', mask_email(str(req_data.get('email') or ''))
        if path == '/api/auth/verify-otp/':
            return ('auth.otp_verified' if status_code < 400 else 'auth.otp_failed'), 'TrustedDevice'
        if path == '/api/auth/resend-otp/':
            return 'auth.otp_resend', 'LoginOTP'
        if path == '/api/auth/register/':
            return 'auth.register', mask_email(str(req_data.get('email') or ''))
        if path == '/api/auth/confirm-email/':
            return 'auth.confirm_email', 'EmailConfirmationToken'
        if path == '/api/auth/logout/':
            return 'auth.logout', 'Session'
        if path == '/api/auth/logout-all/':
            return 'auth.logout_all', 'Session'
        if path.startswith('/api/auth/password-reset'):
            return 'auth.password_reset', mask_email(str(req_data.get('email') or 'Token'))
        if path == '/api/auth/me/':
            return f'account.profile_{verb}', 'SelfProfile'
        if path == '/api/auth/sign-safeguarding/':
            return 'account.safeguarding_sign', 'SafeguardingCharter'
        if path.startswith('/api/auth/contact-change'):
            return f'account.contact_change_{verb}', str(req_data.get('field') or 'Contact')

        if path.startswith('/admin/'):
            parts = [p for p in path.strip('/').split('/') if p]
            if len(parts) >= 3:
                return f'django_admin.{parts[1]}.{parts[2]}', '/'.join(parts[1:4])
            return 'django_admin.action', path[:120]

        # Routes API génériques /api/<module>/<resource>/<id?>/<subaction?>/
        parts = [p for p in path.strip('/').split('/') if p]
        # parts[0] == 'api'
        module = parts[1] if len(parts) > 1 else 'api'
        resource = parts[2] if len(parts) > 2 else module
        obj_id = None
        sub_action = None

        for seg in parts[3:]:
            if NUMERIC_SEGMENT_RE.match(seg) or UUID_SEGMENT_RE.match(seg):
                obj_id = seg[:32]
            else:
                sub_action = seg.replace('-', '_')

        action_name = f"{module}.{resource.replace('-', '_')}.{sub_action or verb}"
        if status_code == 403:
            action_name = f'security.forbidden.{module}'
        elif status_code == 429:
            action_name = f'security.rate_limited.{module}'
        elif status_code >= 500:
            action_name = f'error.server.{module}'

        created_id = resp_data.get('id') if (method == 'POST' and status_code in (200, 201)) else None
        effective_id = obj_id or created_id
        target = f"{resource}:#{effective_id}" if effective_id else resource
        return action_name[:80], target[:120]

    def _build_details(
        self,
        request,
        response,
        req_data: dict,
        resp_data: dict,
    ) -> str:
        parts = []
        if req_data:
            keys = [k for k in req_data.keys() if k not in SENSITIVE_KEYS]
            if keys:
                parts.append(f"champs=[{', '.join(sorted(keys)[:12])}]")
            highlights = []
            for k in sorted(req_data.keys()):
                if k in SAFE_VALUE_KEYS and req_data[k] not in (None, ''):
                    highlights.append(f"{k}={str(req_data[k])[:40]}")
            if highlights:
                parts.extend(highlights[:6])
        elif request.method in WRITE_METHODS and request.content_type and 'multipart' in request.content_type:
            file_keys = list(getattr(request, 'FILES', {}).keys())
            if file_keys:
                parts.append(f"fichiers=[{', '.join(file_keys[:6])}]")

        if resp_data.get('reference_id'):
            parts.append(f"ref={resp_data['reference_id']}")
        if response.status_code >= 400 and resp_data.get('code'):
            parts.append(f"code={resp_data['code']}")

        return ', '.join(parts)[:2000]

    def __call__(self, request):
        path = request.path_info or request.path
        method = (request.method or 'GET').upper()
        req_data = {}
        if method in WRITE_METHODS and path.startswith('/api/'):
            content_type = request.META.get('CONTENT_TYPE', '') or ''
            if 'application/json' in content_type:
                req_data = self._parse_json_body(getattr(request, 'body', b''))

        response = self.get_response(request)

        if getattr(request, '_audit_recorded', False):
            return response

        status_code = getattr(response, 'status_code', 200)
        if not self._should_audit(path, method, status_code):
            return response

        actor = self._resolve_actor(request)
        resp_data = self._parse_response_data(response)

        # Cas particuliers auth : récupérer l'utilisateur et le rôle depuis la réponse JSON
        actor_email_override = ''
        actor_role_override = ''
        if path in (
            '/api/auth/login/',
            '/api/auth/verify-otp/',
            '/api/auth/confirm-email/',
            '/api/auth/register/',
        ):
            user_payload = resp_data.get('user')
            if isinstance(user_payload, dict):
                actor_email_override = str(user_payload.get('email') or '')
                actor_role_override = str(user_payload.get('role') or '')
            elif resp_data.get('email'):
                actor_email_override = str(resp_data['email'])

        action, target = self._resolve_action_and_target(
            path, method, status_code, req_data, resp_data
        )
        details = self._build_details(request, response, req_data, resp_data)
        audit_status = 'OK' if status_code < 400 else 'ERROR'

        record_admin_audit(
            request,
            action=action,
            target=target,
            status=audit_status,
            details=details,
            actor_override=actor,
            actor_email_override=actor_email_override,
            actor_role_override=actor_role_override,
            status_code=status_code,
        )
        return response
