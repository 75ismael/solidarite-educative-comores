import re
import secrets
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.core import signing
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from apps.cms.models import SiteStatus
from apps.core.emails import (
    send_contact_change_code_email,
    send_contact_changed_notice_email,
    send_login_otp_email,
    send_password_reset_email,
    send_registration_confirmation,
)
from .models import ContactChangeRequest, EmailConfirmationToken, LoginOTP, PasswordResetToken, TrustedDevice
from .serializers import (
    AdminUserSerializer,
    ContactChangeRequestSerializer,
    CustomTokenObtainPairSerializer,
    CustomTokenRefreshSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


def _get_client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR', '')
    if xff:
        return xff.split(',')[0].strip()[:64]
    return (request.META.get('REMOTE_ADDR') or '')[:64]


def _get_user_agent(request) -> str:
    return (request.META.get('HTTP_USER_AGENT') or '')[:255]


def _issue_tokens_for_user(user, remember_me=False):
    refresh = CustomTokenObtainPairSerializer.get_token(user, remember_me=remember_me)
    if api_settings.UPDATE_LAST_LOGIN:
        update_last_login(None, user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
        'remember_me': bool(remember_me),
        'session_expires_at': int(refresh['session_max_exp']) * 1000,
        'user': UserSerializer(user).data,
    }


def _revoke_all_user_tokens(user):
    tokens = OutstandingToken.objects.filter(user=user, expires_at__gt=timezone.now())
    for outstanding in tokens:
        BlacklistedToken.objects.get_or_create(token=outstanding)


def _get_security_durations():
    try:
        site_status = SiteStatus.get_solo()
        confirm_hours = max(1, int(site_status.email_confirmation_expiry_hours or 24))
        otp_minutes = max(1, int(site_status.otp_expiry_minutes or 10))
        return confirm_hours, otp_minutes
    except Exception:
        return 24, 10


ACTIVATION_TOKEN_SALT = 'email-activation'
ACTIVATION_EXPIRY_HOURS = 48


def _sign_activation_token(token_uuid) -> str:
    signer = signing.TimestampSigner(salt=ACTIVATION_TOKEN_SALT)
    return signer.sign(str(token_uuid))


def _unsign_activation_token(raw_token: str, max_age_seconds: int = ACTIVATION_EXPIRY_HOURS * 3600):
    if ':' in raw_token:
        signer = signing.TimestampSigner(salt=ACTIVATION_TOKEN_SALT)
        unsigned = signer.unsign(raw_token, max_age=max_age_seconds)
        return uuid.UUID(unsigned)
    return uuid.UUID(raw_token)


def issue_signed_activation_token(
    user,
    *,
    device_id: str = '',
    expiry_hours: int = ACTIVATION_EXPIRY_HOURS,
    notify_admin: bool = True,
    require_password_setup: bool = True,
):
    now = timezone.now()
    EmailConfirmationToken.objects.filter(
        user=user,
        used_at__isnull=True,
        expires_at__gt=now,
    ).update(expires_at=now)
    token_obj = EmailConfirmationToken.objects.create(
        user=user,
        device_id=(device_id or '')[:120],
        expires_at=now + timedelta(hours=expiry_hours),
    )
    signed_token = _sign_activation_token(token_obj.token)
    send_registration_confirmation(
        user,
        token=signed_token,
        expiry_hours=expiry_hours,
        notify_admin=notify_admin,
        require_password_setup=require_password_setup,
    )
    return token_obj, signed_token, expiry_hours


def _issue_confirmation_token(user, device_id='', notify_admin=True):
    confirm_hours, _ = _get_security_durations()
    if not user.has_usable_password():
        token_obj, _, hours = issue_signed_activation_token(
            user,
            device_id=device_id,
            expiry_hours=ACTIVATION_EXPIRY_HOURS,
            notify_admin=notify_admin,
            require_password_setup=True,
        )
        return token_obj, hours
    token_obj = EmailConfirmationToken.objects.create(
        user=user,
        device_id=(device_id or '')[:120],
        expires_at=timezone.now() + timedelta(hours=confirm_hours),
    )
    send_registration_confirmation(
        user,
        token=str(token_obj.token),
        expiry_hours=confirm_hours,
        notify_admin=notify_admin,
    )
    return token_obj, confirm_hours


def _issue_login_otp(user, device_id, request):
    _, otp_minutes = _get_security_durations()
    code = f"{secrets.randbelow(1000000):06d}"
    otp_obj = LoginOTP.objects.create(
        user=user,
        code=code,
        device_id=device_id[:120],
        expires_at=timezone.now() + timedelta(minutes=otp_minutes),
    )
    send_login_otp_email(
        user,
        otp_code=code,
        expiry_minutes=otp_minutes,
        user_agent=_get_user_agent(request),
        ip_address=_get_client_ip(request),
    )
    return otp_obj, otp_minutes


def _register_trusted_device(user, device_id, request):
    clean_id = (device_id or '').strip()[:120]
    if not clean_id:
        return None
    device, _ = TrustedDevice.objects.update_or_create(
        user=user,
        device_id=clean_id,
        defaults={
            'user_agent': _get_user_agent(request),
            'ip_address': _get_client_ip(request),
        },
    )
    return device


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.user

        if not user.email_verified:
            return Response(
                {
                    'detail': "Votre adresse e-mail n'a pas encore été confirmée. Consultez votre boîte mail ou demandez un nouveau lien.",
                    'code': 'EMAIL_NOT_VERIFIED',
                    'email': user.email,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        device_id = (request.data.get('device_id') or '').strip()[:120]
        trusted = (
            TrustedDevice.objects.filter(user=user, device_id=device_id).first()
            if device_id
            else None
        )

        if trusted:
            trusted.user_agent = _get_user_agent(request) or trusted.user_agent
            trusted.ip_address = _get_client_ip(request) or trusted.ip_address
            trusted.save(update_fields=['user_agent', 'ip_address', 'last_used_at'])
            return Response(serializer.validated_data, status=status.HTTP_200_OK)

        effective_device_id = device_id or f"unknown-{uuid.uuid4().hex[:16]}"
        otp_obj, otp_minutes = _issue_login_otp(user, effective_device_id, request)
        return Response(
            {
                'otp_required': True,
                'otp_token': str(otp_obj.challenge_token),
                'email': user.email,
                'expires_minutes': otp_minutes,
                'device_id': effective_device_id,
            },
            status=status.HTTP_200_OK,
        )


class CustomTokenRefreshView(TokenRefreshView):
    serializer_class = CustomTokenRefreshSerializer


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = (request.data.get('refresh') or '').strip()
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        return Response({'detail': 'Déconnexion effectuée avec succès.'}, status=status.HTTP_200_OK)


class LogoutAllView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        _revoke_all_user_tokens(request.user)
        return Response(
            {'detail': 'Toutes vos sessions actives ont été révoquées.'},
            status=status.HTTP_200_OK,
        )


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        device_id = (request.data.get('device_id') or '').strip()[:120]
        _, confirm_hours = _issue_confirmation_token(user, device_id=device_id, notify_admin=True)

        payload = _issue_tokens_for_user(user)
        payload['requires_email_confirmation'] = True
        payload['confirmation_expiry_hours'] = confirm_hours
        return Response(payload, status=status.HTTP_201_CREATED)


class ConfirmEmailView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        token_val = (request.data.get('token') or '').strip()
        device_id = (request.data.get('device_id') or '').strip()[:120]

        if not token_val:
            return Response(
                {'detail': 'Jeton de confirmation manquant.', 'code': 'TOKEN_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token_uuid = _unsign_activation_token(token_val)
        except signing.SignatureExpired:
            expired_email = ''
            raw_prefix = token_val.split(':', 1)[0]
            try:
                tok = EmailConfirmationToken.objects.select_related('user').filter(token=uuid.UUID(raw_prefix)).first()
                if tok:
                    expired_email = tok.user.email
            except Exception:
                pass
            return Response(
                {
                    'detail': "Ce lien d'activation a expiré (validité 48h). Demandez un nouveau lien ci-dessous.",
                    'code': 'TOKEN_EXPIRED',
                    'email': expired_email,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        except (ValueError, signing.BadSignature):
            return Response(
                {'detail': 'Lien de confirmation invalide.', 'code': 'TOKEN_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token_obj = EmailConfirmationToken.objects.select_related('user').filter(token=token_uuid).first()
        if not token_obj:
            return Response(
                {'detail': 'Ce lien de confirmation est introuvable.', 'code': 'TOKEN_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = token_obj.user
        if token_obj.used_at is not None:
            return Response(
                {
                    'detail': 'Ce lien de confirmation a déjà été utilisé. Vous pouvez vous connecter.',
                    'code': 'TOKEN_ALREADY_USED',
                    'email': user.email,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if token_obj.expires_at <= timezone.now():
            return Response(
                {
                    'detail': 'Ce lien de confirmation a expiré. Demandez un nouveau lien ci-dessous.',
                    'code': 'TOKEN_EXPIRED',
                    'email': user.email,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        needs_password_setup = not user.has_usable_password()
        if needs_password_setup:
            if 'password' not in request.data:
                return Response(
                    {
                        'requires_password_setup': True,
                        'email': user.email,
                        'first_name': user.first_name,
                        'detail': 'Veuillez définir votre mot de passe pour activer votre espace famille.',
                    },
                    status=status.HTTP_200_OK,
                )

            password = request.data.get('password') or ''
            confirm_password = request.data.get('confirm_password')
            if len(password) < 6:
                return Response(
                    {'detail': 'Le mot de passe doit comporter au moins 6 caractères.', 'code': 'PASSWORD_TOO_SHORT'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if confirm_password is not None and password != confirm_password:
                return Response(
                    {'detail': 'Les deux mots de passe ne correspondent pas.', 'code': 'PASSWORD_MISMATCH'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.set_password(password)
            user.email_verified = True
            user.is_active = True
            user.save(update_fields=['password', 'email_verified', 'is_active'])
        else:
            user.email_verified = True
            user.is_active = True
            user.save(update_fields=['email_verified', 'is_active'])

        token_obj.used_at = timezone.now()
        token_obj.save(update_fields=['used_at'])

        if token_obj.device_id:
            _register_trusted_device(user, token_obj.device_id, request)
        if device_id:
            _register_trusted_device(user, device_id, request)

        payload = _issue_tokens_for_user(user)
        payload['detail'] = (
            'Compte activé et mot de passe enregistré avec succès ! Redirection vers votre espace famille...'
            if needs_password_setup
            else 'Adresse e-mail confirmée avec succès ! Redirection vers votre espace...'
        )
        return Response(payload, status=status.HTTP_200_OK)


class ResendActivationView(APIView):
    """Renvoie un lien d'activation signé (48h) avec limitation de 60 secondes entre deux envois."""

    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'
    RESEND_COOLDOWN_SECONDS = 60

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        device_id = (request.data.get('device_id') or '').strip()[:120]

        if not email:
            return Response(
                {'detail': 'Veuillez saisir votre adresse e-mail.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_email(email)
        except DjangoValidationError:
            return Response(
                {'detail': 'Veuillez saisir une adresse e-mail valide.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        if user and user.email_verified:
            return Response(
                {
                    'detail': 'Cette adresse e-mail est déjà activée. Vous pouvez vous connecter directement.',
                    'already_verified': True,
                },
                status=status.HTTP_200_OK,
            )

        now_ts = timezone.now().timestamp()
        cooldown_key = f'resend_activation:{email}'
        last_sent_ts = cache.get(cooldown_key)
        if last_sent_ts is not None:
            elapsed = now_ts - float(last_sent_ts)
            if elapsed < self.RESEND_COOLDOWN_SECONDS:
                wait_seconds = max(1, int(self.RESEND_COOLDOWN_SECONDS - elapsed + 0.999))
                return Response(
                    {
                        'detail': f"Veuillez patienter encore {wait_seconds} seconde(s) avant de renvoyer l'e-mail d'activation.",
                        'code': 'RESEND_COOLDOWN',
                        'retry_after_seconds': wait_seconds,
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS,
                    headers={'Retry-After': str(wait_seconds)},
                )

        if user and not user.email_verified:
            issue_signed_activation_token(
                user,
                device_id=device_id,
                expiry_hours=ACTIVATION_EXPIRY_HOURS,
                notify_admin=False,
                require_password_setup=not user.has_usable_password(),
            )

        cache.set(cooldown_key, now_ts, timeout=self.RESEND_COOLDOWN_SECONDS)
        return Response(
            {
                'detail': (
                    f"Si un compte en attente d'activation correspond à {email}, un nouveau lien "
                    f"vient d'être envoyé (valable {ACTIVATION_EXPIRY_HOURS}h)."
                ),
                'cooldown_seconds': self.RESEND_COOLDOWN_SECONDS,
                'activation_expiry_hours': ACTIVATION_EXPIRY_HOURS,
            },
            status=status.HTTP_200_OK,
        )


class ResendConfirmationView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        device_id = (request.data.get('device_id') or '').strip()[:120]

        if not email:
            return Response(
                {'detail': 'Veuillez saisir votre adresse e-mail.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        if user and user.email_verified:
            return Response(
                {
                    'detail': 'Cette adresse e-mail est déjà confirmée. Vous pouvez vous connecter directement.',
                    'already_verified': True,
                },
                status=status.HTTP_200_OK,
            )

        confirm_hours, _ = _get_security_durations()
        if user and not user.email_verified:
            _, confirm_hours = _issue_confirmation_token(user, device_id=device_id, notify_admin=False)

        return Response(
            {
                'detail': f"Si un compte en attente de validation correspond à {email}, un nouveau lien vient d'être envoyé (valable {confirm_hours}h).",
                'confirmation_expiry_hours': confirm_hours,
            },
            status=status.HTTP_200_OK,
        )


class VerifyOTPView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'otp'

    def post(self, request):
        otp_token = (request.data.get('otp_token') or '').strip()
        code = (request.data.get('code') or '').strip()
        device_id = (request.data.get('device_id') or '').strip()[:120]
        trust_device = request.data.get('trust_device', True)

        if not otp_token or not code:
            return Response(
                {'detail': 'Veuillez saisir le code de vérification.', 'code': 'OTP_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token_uuid = uuid.UUID(otp_token)
        except ValueError:
            return Response(
                {'detail': 'Session de vérification invalide.', 'code': 'OTP_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp_obj = LoginOTP.objects.select_related('user').filter(challenge_token=token_uuid).first()
        if not otp_obj:
            return Response(
                {'detail': 'Demande de vérification introuvable.', 'code': 'OTP_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp_obj.used_at is not None:
            return Response(
                {'detail': 'Ce code a déjà été utilisé. Veuillez vous reconnecter.', 'code': 'OTP_USED'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp_obj.expires_at <= timezone.now():
            return Response(
                {'detail': 'Ce code a expiré. Demandez un nouveau code par e-mail.', 'code': 'OTP_EXPIRED'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp_obj.attempts >= 5:
            return Response(
                {'detail': 'Nombre maximal de tentatives atteint. Veuillez vous reconnecter.', 'code': 'OTP_LOCKED'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if code != otp_obj.code:
            otp_obj.attempts += 1
            otp_obj.save(update_fields=['attempts'])
            remaining = max(0, 5 - otp_obj.attempts)
            return Response(
                {
                    'detail': f'Code incorrect. Il vous reste {remaining} tentative(s).',
                    'code': 'OTP_MISMATCH',
                    'remaining_attempts': remaining,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp_obj.used_at = timezone.now()
        otp_obj.save(update_fields=['used_at'])

        if trust_device:
            _register_trusted_device(otp_obj.user, device_id or otp_obj.device_id, request)

        remember_me = bool(request.data.get('remember_me', False))
        payload = _issue_tokens_for_user(otp_obj.user, remember_me=remember_me)
        payload['detail'] = 'Appareil vérifié avec succès.'
        return Response(payload, status=status.HTTP_200_OK)


class ResendOTPView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'otp'

    RESEND_COOLDOWN_SECONDS = 30
    MAX_RECENT_OTPS = 5

    def post(self, request):
        otp_token = (request.data.get('otp_token') or '').strip()
        device_id = (request.data.get('device_id') or '').strip()[:120]

        if not otp_token:
            return Response({'detail': 'Session de vérification manquante.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            token_uuid = uuid.UUID(otp_token)
        except ValueError:
            return Response({'detail': 'Session de vérification invalide.'}, status=status.HTTP_400_BAD_REQUEST)

        prev_otp = LoginOTP.objects.select_related('user').filter(challenge_token=token_uuid).first()
        if not prev_otp:
            return Response(
                {'detail': 'Session expirée. Veuillez ressaisir vos identifiants.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        elapsed = (now - prev_otp.created_at).total_seconds()
        if elapsed < self.RESEND_COOLDOWN_SECONDS:
            wait_seconds = max(1, int(self.RESEND_COOLDOWN_SECONDS - elapsed))
            return Response(
                {
                    'detail': f'Veuillez patienter encore {wait_seconds} seconde(s) avant de demander un nouveau code.',
                    'code': 'OTP_COOLDOWN',
                    'retry_after_seconds': wait_seconds,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        recent_count = LoginOTP.objects.filter(
            user=prev_otp.user,
            created_at__gte=now - timedelta(minutes=15),
        ).count()
        if recent_count >= self.MAX_RECENT_OTPS:
            return Response(
                {
                    'detail': 'Trop de codes demandés récemment. Veuillez patienter quelques minutes avant de vous reconnecter.',
                    'code': 'OTP_RESEND_LIMIT',
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        new_otp, otp_minutes = _issue_login_otp(
            prev_otp.user,
            device_id or prev_otp.device_id,
            request,
        )
        return Response(
            {
                'otp_token': str(new_otp.challenge_token),
                'expires_minutes': otp_minutes,
                'detail': f'Un nouveau code vient d’être envoyé à {prev_otp.user.email} (valable {otp_minutes} min).',
            },
            status=status.HTTP_200_OK,
        )


class CheckEmailView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        if not email or '@' not in email:
            return Response({'exists': False}, status=status.HTTP_200_OK)
        exists = User.objects.filter(email__iexact=email).exists()
        return Response(
            {
                'exists': exists,
                'detail': (
                    "Cette adresse e-mail possède déjà un compte JeMentore."
                    if exists
                    else ""
                ),
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        if not email or '@' not in email:
            return Response(
                {'detail': 'Veuillez saisir une adresse e-mail valide.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        expiry_minutes = 60
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user:
            token_obj = PasswordResetToken.objects.create(
                user=user,
                expires_at=timezone.now() + timedelta(minutes=expiry_minutes),
            )
            send_password_reset_email(user, token=str(token_obj.token), expiry_minutes=expiry_minutes)

        return Response(
            {
                'detail': (
                    f"Si un compte actif correspond à {email}, un e-mail contenant un lien "
                    f"pour définir un nouveau mot de passe vient d'être envoyé (valable {expiry_minutes} min)."
                ),
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'

    def post(self, request):
        token_val = (request.data.get('token') or '').strip()
        new_password = request.data.get('new_password') or ''
        device_id = (request.data.get('device_id') or '').strip()[:120]

        if not token_val:
            return Response(
                {'detail': 'Lien de réinitialisation incomplet.', 'code': 'TOKEN_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(new_password) < 6:
            return Response(
                {'detail': 'Le nouveau mot de passe doit comporter au moins 6 caractères.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token_uuid = uuid.UUID(token_val)
        except ValueError:
            return Response(
                {'detail': 'Lien de réinitialisation invalide.', 'code': 'TOKEN_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        token_obj = PasswordResetToken.objects.select_related('user').filter(token=token_uuid).first()
        if not token_obj:
            return Response(
                {'detail': 'Ce lien de réinitialisation est introuvable.', 'code': 'TOKEN_INVALID'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if token_obj.used_at is not None:
            return Response(
                {'detail': 'Ce lien a déjà été utilisé. Demandez un nouveau lien si besoin.', 'code': 'TOKEN_ALREADY_USED'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if token_obj.expires_at <= timezone.now():
            return Response(
                {'detail': 'Ce lien de réinitialisation a expiré. Demandez-en un nouveau.', 'code': 'TOKEN_EXPIRED'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = token_obj.user
        user.set_password(new_password)
        update_fields = ['password']
        if not user.email_verified:
            user.email_verified = True
            update_fields.append('email_verified')
        user.save(update_fields=update_fields)

        token_obj.used_at = timezone.now()
        token_obj.save(update_fields=['used_at'])

        # Révoquer les anciennes sessions actives après changement de mot de passe
        _revoke_all_user_tokens(user)

        if device_id:
            _register_trusted_device(user, device_id, request)

        return Response(
            {
                'detail': 'Votre mot de passe a été modifié avec succès ! Vous pouvez maintenant vous connecter.',
                'email': user.email,
            },
            status=status.HTTP_200_OK,
        )

class CurrentUserView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_object(self):
        return self.request.user

class SignSafeguardingCharterView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        user.safeguarding_signed = True
        user.save(update_fields=['safeguarding_signed'])
        return Response({
            'detail': 'Charte de protection des mineurs signée avec succès.',
            'user': UserSerializer(user).data
        })

class UserListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        from django.db.models import Q
        from apps.territories.scoping import (
            get_user_territorial_scope,
            validate_territorial_query_params,
        )

        scope = get_user_territorial_scope(self.request.user)
        role_filter = self.request.query_params.get('role')

        if scope.is_national:
            qs = User.objects.all()
        elif scope.level == 'ISLAND' and scope.island_ids:
            qs = User.objects.filter(
                Q(origin_city__island_id__in=scope.island_ids, origin_verified=True)
                | Q(
                    Q(volunteer_profile__origin_verified=True) | Q(volunteer_profile__verification_status='PENDING'),
                    volunteer_profile__origin_city__island_id__in=scope.island_ids,
                )
                | Q(
                    Q(students__origin_verified=True) | Q(students__registration_status='PENDING'),
                    students__origin_city__island_id__in=scope.island_ids,
                )
                | Q(
                    Q(student_profile__origin_verified=True) | Q(student_profile__registration_status='PENDING'),
                    student_profile__origin_city__island_id__in=scope.island_ids,
                )
            ).exclude(role__in=['ADMIN', 'TECH']).distinct()
        elif scope.level == 'MUNICIPAL' and scope.city_ids:
            qs = User.objects.filter(
                Q(origin_city_id__in=scope.city_ids, origin_verified=True)
                | Q(
                    Q(volunteer_profile__origin_verified=True) | Q(volunteer_profile__verification_status='PENDING'),
                    volunteer_profile__origin_city_id__in=scope.city_ids,
                )
                | Q(
                    Q(students__origin_verified=True) | Q(students__registration_status='PENDING'),
                    students__origin_city_id__in=scope.city_ids,
                )
                | Q(
                    Q(student_profile__origin_verified=True) | Q(student_profile__registration_status='PENDING'),
                    student_profile__origin_city_id__in=scope.city_ids,
                )
            ).exclude(role__in=['ADMIN', 'TECH', 'ISLAND_MANAGER']).distinct()
        else:
            validate_territorial_query_params(self.request, User.objects.none())
            return User.objects.none()

        validate_territorial_query_params(self.request, qs, island_field=None, city_field=None)
        island_id = self.request.query_params.get('island_id')
        city_id = self.request.query_params.get('city_id')
        if island_id and str(island_id).isdigit():
            isl = int(island_id)
            qs = qs.filter(
                Q(origin_city__island_id=isl)
                | Q(volunteer_profile__origin_city__island_id=isl)
                | Q(students__origin_city__island_id=isl)
                | Q(student_profile__origin_city__island_id=isl)
            ).distinct()
        if city_id and str(city_id).isdigit():
            cid = int(city_id)
            qs = qs.filter(
                Q(origin_city_id=cid)
                | Q(volunteer_profile__origin_city_id=cid)
                | Q(students__origin_city_id=cid)
                | Q(student_profile__origin_city_id=cid)
            ).distinct()

        if role_filter:
            qs = qs.filter(role=role_filter)
        return qs


class IsAdminOrTechUser(permissions.BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(
            u
            and u.is_authenticated
            and (u.role in ['TECH', 'ADMIN'] or u.is_superuser)
        )


class ManageUserListView(generics.ListAPIView):
    queryset = User.objects.all().order_by('-date_joined')
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminOrTechUser]
    pagination_class = None


class ManageUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = User.objects.all()
    serializer_class = AdminUserSerializer
    permission_classes = [IsAdminOrTechUser]

    def update(self, request, *args, **kwargs):
        target = self.get_object()
        if target.is_superuser and not request.user.is_superuser:
            return Response(
                {'detail': 'Seul un super-administrateur peut modifier ce compte.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if target.pk == request.user.pk and not request.user.is_superuser:
            forbidden_self_fields = {'role', 'is_active', 'is_staff', 'is_superuser'}
            if any(k in request.data for k in forbidden_self_fields):
                return Response(
                    {'detail': 'Vous ne pouvez pas modifier votre propre rôle ou statut de compte.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
        old_identity = {
            'first_name': target.first_name,
            'last_name': target.last_name,
            'gender': target.gender,
            'birth_date': str(target.birth_date or ''),
        }
        response = super().update(request, *args, **kwargs)
        target.refresh_from_db()
        if not target.is_active:
            _revoke_all_user_tokens(target)
        try:
            from apps.admin_dashboard.services import record_admin_audit
            record_admin_audit(
                request,
                action='user.update',
                target=target.email,
                status='OK',
                details=f"role={target.role}, active={target.is_active}, verified={target.is_verified}",
            )
            new_identity = {
                'first_name': target.first_name,
                'last_name': target.last_name,
                'gender': target.gender,
                'birth_date': str(target.birth_date or ''),
            }
            changed_identity = [
                f"{k}: '{old_identity[k]}' -> '{new_identity[k]}'"
                for k in old_identity
                if old_identity[k] != new_identity[k]
            ]
            if changed_identity:
                record_admin_audit(
                    request,
                    action='user.identity_update',
                    target=target.email,
                    status='OK',
                    details='; '.join(changed_identity),
                )
        except Exception:
            pass
        return response

    def destroy(self, request, *args, **kwargs):
        target = self.get_object()
        if target.pk == request.user.pk:
            return Response(
                {'detail': 'Vous ne pouvez pas supprimer votre propre compte connecté.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if target.is_superuser and not request.user.is_superuser:
            return Response(
                {'detail': 'Action non autorisée sur un compte super-administrateur.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        target_email = target.email
        res = super().destroy(request, *args, **kwargs)
        try:
            from apps.admin_dashboard.services import record_admin_audit
            record_admin_audit(request, action='user.delete', target=target_email, status='OK')
        except Exception:
            pass
        return res


def _normalize_phone_number(raw: str) -> str:
    cleaned = ' '.join((raw or '').strip().split())
    if not cleaned:
        raise ValueError('Veuillez saisir un numéro de téléphone / WhatsApp valide.')
    if len(cleaned) > 30 or not re.match(r'^[+0-9()\-\s.]+$', cleaned):
        raise ValueError('Format de numéro invalide (utilisez uniquement chiffres, +, espaces ou tirets).')
    digits = re.sub(r'\D', '', cleaned)
    if len(digits) < 6 or len(digits) > 16:
        raise ValueError('Le numéro de téléphone doit contenir entre 6 et 16 chiffres.')
    return cleaned


class ContactChangePendingListView(APIView):
    """Liste les demandes de modification e-mail/téléphone en attente de validation pour l'utilisateur connecté."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        pending = ContactChangeRequest.objects.filter(
            user=request.user,
            verified_at__isnull=True,
            expires_at__gt=now,
            attempts__lt=5,
        ).order_by('-created_at')
        return Response(ContactChangeRequestSerializer(pending, many=True).data)


class ContactChangeRequestView(APIView):
    """Initie une modification d'e-mail ou de numéro de téléphone et envoie un code à 6 chiffres."""
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'otp'

    def post(self, request):
        user = request.user
        field = (request.data.get('field') or '').strip().upper()
        raw_value = (request.data.get('new_value') or '').strip()

        if field not in (ContactChangeRequest.Field.EMAIL, ContactChangeRequest.Field.PHONE):
            return Response(
                {'detail': 'Champ non supporté. Choisissez EMAIL ou PHONE.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if field == ContactChangeRequest.Field.EMAIL:
            normalized = raw_value.lower()
            try:
                validate_email(normalized)
            except DjangoValidationError:
                return Response(
                    {'detail': "Veuillez saisir une adresse e-mail valide."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if normalized == (user.email or '').strip().lower():
                return Response(
                    {'detail': 'Cette adresse e-mail est déjà celle de votre compte.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if User.objects.filter(email__iexact=normalized).exclude(pk=user.pk).exists():
                return Response(
                    {'detail': 'Cette adresse e-mail est déjà associée à un autre compte.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            info_msg = f'Un code de vérification à 6 chiffres a été envoyé à {normalized}.'
        else:
            if not user.email_verified:
                return Response(
                    {'detail': "Confirmez d'abord votre adresse e-mail avant de modifier votre numéro."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                normalized = _normalize_phone_number(raw_value)
            except ValueError as exc:
                return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
            if normalized == (user.phone or '').strip():
                return Response(
                    {'detail': 'Ce numéro est déjà celui enregistré sur votre profil.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            info_msg = (
                f'Un code de vérification à 6 chiffres a été envoyé à {user.email} '
                f'pour valider le numéro {normalized}.'
            )

        now = timezone.now()
        ContactChangeRequest.objects.filter(
            user=user,
            field=field,
            verified_at__isnull=True,
            expires_at__gt=now,
        ).update(expires_at=now)

        _, otp_minutes = _get_security_durations()
        code = ''.join(secrets.choice('0123456789') for _ in range(6))
        req_obj = ContactChangeRequest.objects.create(
            user=user,
            field=field,
            new_value=normalized,
            code=code,
            expires_at=now + timedelta(minutes=otp_minutes),
        )

        send_contact_change_code_email(
            user,
            field=field,
            new_value=normalized,
            code=code,
            expiry_minutes=otp_minutes,
        )

        return Response(
            {
                'detail': f'{info_msg} (valable {otp_minutes} min)',
                'expires_minutes': otp_minutes,
                'request': ContactChangeRequestSerializer(req_obj).data,
            },
            status=status.HTTP_201_CREATED,
        )


class ContactChangeConfirmView(APIView):
    """Vérifie le code à 6 chiffres et applique enfin la nouvelle adresse e-mail ou le nouveau numéro."""
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'otp'

    def post(self, request):
        user = request.user
        challenge_token = (request.data.get('challenge_token') or '').strip()
        code = (request.data.get('code') or '').strip()

        if not challenge_token or not code:
            return Response(
                {'detail': 'Veuillez renseigner le code de vérification.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token_uuid = uuid.UUID(challenge_token)
        except ValueError:
            return Response(
                {'detail': 'Demande de vérification invalide.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        req_obj = ContactChangeRequest.objects.filter(
            challenge_token=token_uuid,
            user=user,
        ).first()
        if not req_obj:
            return Response(
                {'detail': 'Demande de modification introuvable.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if req_obj.verified_at is not None:
            return Response(
                {'detail': 'Cette demande a déjà été validée.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        if req_obj.expires_at <= now:
            return Response(
                {'detail': 'Ce code a expiré. Demandez un nouveau code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if req_obj.attempts >= 5:
            return Response(
                {'detail': 'Trop de tentatives incorrectes. Veuillez relancer une demande.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if code != req_obj.code:
            req_obj.attempts += 1
            req_obj.save(update_fields=['attempts'])
            remaining = max(0, 5 - req_obj.attempts)
            return Response(
                {'detail': f'Code incorrect ({remaining} essai(s) restant(s)).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        previous_email = user.email
        if req_obj.field == ContactChangeRequest.Field.EMAIL:
            if User.objects.filter(email__iexact=req_obj.new_value).exclude(pk=user.pk).exists():
                return Response(
                    {'detail': "Cette adresse e-mail vient d'être attribuée à un autre compte."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.email = req_obj.new_value
            user.email_verified = True
            user.save(update_fields=['email', 'email_verified'])
            success_msg = f'Votre adresse e-mail a été vérifiée et mise à jour ({user.email}).'
        else:
            user.phone = req_obj.new_value
            user.save(update_fields=['phone'])
            success_msg = f'Votre numéro de téléphone a été vérifié et mis à jour ({user.phone}).'

        req_obj.verified_at = now
        req_obj.save(update_fields=['verified_at'])

        send_contact_changed_notice_email(
            previous_email=previous_email,
            full_name=user.get_full_name() or user.username,
            field=req_obj.field,
            new_value=req_obj.new_value,
        )

        return Response(
            {
                'detail': success_msg,
                'user': UserSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class ContactChangeCancelView(APIView):
    """Annule une demande de changement de coordonnées en attente."""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, challenge_token):
        deleted, _ = ContactChangeRequest.objects.filter(
            user=request.user,
            challenge_token=challenge_token,
            verified_at__isnull=True,
        ).delete()
        if not deleted:
            return Response({'detail': 'Demande introuvable.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'detail': 'Demande annulée.'}, status=status.HTTP_200_OK)
