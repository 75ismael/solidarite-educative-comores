from datetime import timedelta
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenObtainSerializer,
    TokenRefreshSerializer,
)
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken
from apps.core.validators import validate_safe_raster_image
from .models import ContactChangeRequest

User = get_user_model()


class RememberMeRefreshToken(RefreshToken):
    lifetime = getattr(settings, 'REMEMBER_ME_REFRESH_LIFETIME', timedelta(days=7))


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    remember_me = serializers.BooleanField(required=False, default=False)

    @classmethod
    def get_token(cls, user, remember_me=False):
        token_cls = RememberMeRefreshToken if remember_me else cls.token_class
        token = token_cls.for_user(user)
        token['email'] = user.email
        token['role'] = user.role
        token['name'] = user.get_full_name() or user.username
        token['remember_me'] = bool(remember_me)
        token['session_max_exp'] = int(token['exp'])
        return token

    def validate(self, attrs):
        data = TokenObtainSerializer.validate(self, attrs)
        remember_me = bool(attrs.get('remember_me', False))
        refresh = self.get_token(self.user, remember_me=remember_me)

        data['refresh'] = str(refresh)
        data['access'] = str(refresh.access_token)
        data['remember_me'] = remember_me
        data['session_expires_at'] = int(refresh['session_max_exp']) * 1000
        data['user'] = UserSerializer(self.user).data

        if api_settings.UPDATE_LAST_LOGIN:
            update_last_login(None, self.user)

        return data


class CustomTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        refresh = self.token_class(attrs['refresh'])

        if 'session_max_exp' in refresh.payload:
            refresh.check_exp(claim='session_max_exp')

        user_id = refresh.payload.get(api_settings.USER_ID_CLAIM, None)
        if user_id:
            try:
                user = User.objects.get(**{api_settings.USER_ID_FIELD: user_id})
            except User.DoesNotExist:
                raise AuthenticationFailed(
                    self.error_messages['no_active_account'],
                    'no_active_account',
                )
            if not api_settings.USER_AUTHENTICATION_RULE(user):
                raise AuthenticationFailed(
                    self.error_messages['no_active_account'],
                    'no_active_account',
                )

        remember_me = bool(refresh.payload.get('remember_me', False))
        session_max_exp = refresh.payload.get('session_max_exp')

        data = {
            'access': str(refresh.access_token),
            'remember_me': remember_me,
        }
        if session_max_exp is not None:
            data['session_expires_at'] = int(session_max_exp) * 1000

        if api_settings.ROTATE_REFRESH_TOKENS:
            if api_settings.BLACKLIST_AFTER_ROTATION:
                try:
                    refresh.blacklist()
                except AttributeError:
                    pass

            refresh.set_jti()
            refresh.set_iat()
            target_lifetime = (
                RememberMeRefreshToken.lifetime
                if remember_me
                else api_settings.REFRESH_TOKEN_LIFETIME
            )
            refresh.set_exp(from_time=refresh.current_time, lifetime=target_lifetime)

            if session_max_exp is not None and int(refresh['exp']) > int(session_max_exp):
                refresh['exp'] = int(session_max_exp)

            refresh.outstand()
            data['refresh'] = str(refresh)

        return data

class UserSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    island_display = serializers.CharField(source='get_island_display', read_only=True)
    gender_display = serializers.CharField(source='get_gender_display', read_only=True)
    origin_city_name = serializers.CharField(source='origin_city.name', read_only=True, default='')
    origin_island_code = serializers.SerializerMethodField()
    origin_island_name = serializers.SerializerMethodField()
    current_city_name = serializers.CharField(source='current_city.name', read_only=True, default='')
    territorial_scope = serializers.SerializerMethodField()
    avatar_display = serializers.SerializerMethodField()
    remove_avatar = serializers.BooleanField(write_only=True, required=False, default=False)
    mentor_profile_completed = serializers.SerializerMethodField()
    has_active_pairing = serializers.SerializerMethodField()
    identity_locked = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'role', 'role_display', 'gender', 'gender_display', 'birth_date',
            'phone', 'island', 'island_display',
            'city', 'origin_city', 'origin_city_name', 'origin_island_code',
            'origin_island_name', 'origin_verified', 'current_city', 'current_city_name',
            'territorial_scope',
            'email_verified', 'is_verified', 'is_association_member',
            'can_register_families', 'created_by',
            'safeguarding_signed', 'mentor_profile_completed', 'has_active_pairing', 'identity_locked',
            'avatar', 'avatar_url', 'avatar_display',
            'remove_avatar', 'bio', 'date_joined',
            'is_staff', 'is_superuser',
        ]
        read_only_fields = [
            'id', 'role', 'origin_verified', 'email_verified', 'is_verified',
            'is_association_member', 'can_register_families', 'created_by',
            'mentor_profile_completed', 'has_active_pairing', 'identity_locked',
            'date_joined', 'is_staff', 'is_superuser',
        ]

    def get_origin_island_code(self, obj):
        isl = obj.origin_island
        return isl.code if isl else ''

    def get_origin_island_name(self, obj):
        isl = obj.origin_island
        return isl.name if isl else ''

    def get_territorial_scope(self, obj):
        from apps.territories.scoping import get_user_territorial_scope
        return get_user_territorial_scope(obj).to_dict()

    def get_avatar_display(self, obj):
        return obj.effective_avatar

    def get_has_active_pairing(self, obj):
        has_volunteer_active = (
            getattr(obj, 'role', '') == User.Role.VOLUNTEER
            and obj.volunteer_pairings.filter(status='ACTIVE').exists()
        )
        if has_volunteer_active:
            return True
        if getattr(obj, 'role', '') == User.Role.STUDENT:
            try:
                stu = obj.student_profile
            except Exception:
                stu = None
            if stu and stu.pairings.filter(status='ACTIVE').exists():
                return True
        return False

    def get_identity_locked(self, obj):
        if obj.role in (User.Role.ADMIN, User.Role.TECH, User.Role.COORDINATOR) or obj.is_superuser:
            return False
        if bool(obj.is_verified):
            return True
        return self.get_has_active_pairing(obj)

    def get_mentor_profile_completed(self, obj):
        if obj.role != User.Role.VOLUNTEER:
            return False
        if not obj.safeguarding_signed:
            return False
        try:
            profile = obj.volunteer_profile
        except Exception:
            return False
        return bool(
            profile
            and (profile.availabilities or '').strip()
            and profile.subjects.exists()
        )

    def validate_avatar(self, value):
        return validate_safe_raster_image(value, max_size_mb=5, field_label='La photo')

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is not None:
            try:
                vp = self.instance.volunteer_profile
            except Exception:
                vp = None

            origin_is_validated = bool(self.instance.origin_verified or (vp and vp.origin_verified))
            can_edit_validated_origin = bool(
                self.instance.role in (User.Role.ADMIN, User.Role.TECH, User.Role.COORDINATOR)
                or self.instance.is_superuser
            )
            if (
                'origin_city' in attrs
                and origin_is_validated
                and attrs.get('origin_city') != self.instance.origin_city
                and not can_edit_validated_origin
            ):
                raise serializers.ValidationError({
                    'origin_city': "Votre ville d'origine est déjà validée et ne peut être modifiée que par la coordination ou l'administration.",
                })

            if self.get_identity_locked(self.instance):
                identity_errors = {}
                lock_msg = (
                    "Cette information d'identité est verrouillée après validation du compte. "
                    "Signalez toute erreur à la coordination."
                )
                if 'first_name' in attrs and (attrs.get('first_name') or '').strip() != (self.instance.first_name or '').strip():
                    identity_errors['first_name'] = lock_msg
                if 'last_name' in attrs and (attrs.get('last_name') or '').strip() != (self.instance.last_name or '').strip():
                    identity_errors['last_name'] = lock_msg
                if 'gender' in attrs and attrs.get('gender') != self.instance.gender:
                    identity_errors['gender'] = lock_msg
                if 'birth_date' in attrs and attrs.get('birth_date') != self.instance.birth_date:
                    identity_errors['birth_date'] = lock_msg
                if identity_errors:
                    raise serializers.ValidationError(identity_errors)
            if 'email' in attrs:
                incoming_email = (attrs.get('email') or '').strip().lower()
                current_email = (self.instance.email or '').strip().lower()
                if incoming_email != current_email:
                    raise serializers.ValidationError({
                        'email': "La modification de l'adresse e-mail nécessite une vérification par code avant d'être prise en compte.",
                    })
            if 'phone' in attrs:
                incoming_phone = (attrs.get('phone') or '').strip()
                current_phone = (self.instance.phone or '').strip()
                if current_phone and incoming_phone != current_phone:
                    raise serializers.ValidationError({
                        'phone': "La modification du numéro de téléphone nécessite une vérification par code avant d'être prise en compte.",
                    })
        return attrs

    def update(self, instance, validated_data):
        remove_avatar = validated_data.pop('remove_avatar', False)
        new_avatar = validated_data.get('avatar')

        old_island = instance.island
        old_city = (instance.city or '').strip()
        old_current_city_id = instance.current_city_id
        old_current_city_name = instance.current_city.name if old_current_city_id else ''
        old_origin_city_id = instance.origin_city_id
        old_identity = {
            'first_name': instance.first_name,
            'last_name': instance.last_name,
            'gender': instance.gender,
            'birth_date': str(instance.birth_date or ''),
        }

        if remove_avatar:
            if instance.avatar:
                instance.avatar.delete(save=False)
            instance.avatar = None
            validated_data['avatar_url'] = ''
        elif new_avatar and instance.avatar and instance.avatar.name != new_avatar.name:
            instance.avatar.delete(save=False)

        user = super().update(instance, validated_data)

        new_identity = {
            'first_name': user.first_name,
            'last_name': user.last_name,
            'gender': user.gender,
            'birth_date': str(user.birth_date or ''),
        }
        changed_identity = [
            f"{k}: '{old_identity[k]}' -> '{new_identity[k]}'"
            for k in old_identity
            if old_identity[k] != new_identity[k]
        ]
        if changed_identity and self.context.get('request') is not None:
            try:
                from apps.admin_dashboard.services import record_admin_audit
                record_admin_audit(
                    self.context.get('request'),
                    action='user.identity_update',
                    target=f'user:#{user.id}',
                    status='OK',
                    details='; '.join(changed_identity),
                )
            except Exception:
                pass

        try:
            vp = user.volunteer_profile
        except Exception:
            vp = None

        origin_changed = 'origin_city' in validated_data and user.origin_city_id != old_origin_city_id
        if origin_changed and not user.origin_verified and not (vp and vp.origin_verified):
            if vp is not None:
                vp.origin_city = user.origin_city
                vp.origin_verified = False
                vp.verification_status = 'PENDING'
                vp.save(update_fields=['origin_city', 'origin_verified', 'verification_status'])

        residence_changed = (
            old_island != user.island
            or old_city.lower() != (user.city or '').strip().lower()
            or old_current_city_id != user.current_city_id
        )
        if residence_changed:
            if vp is not None and 'current_city' in validated_data and vp.current_city_id != user.current_city_id:
                vp.current_city = user.current_city
                vp.save(update_fields=['current_city'])

            old_desc = ', '.join(filter(None, [old_current_city_name or old_city, old_island]))
            new_city_name = user.current_city.name if user.current_city_id else (user.city or '').strip()
            new_desc = ', '.join(filter(None, [new_city_name, user.island]))
            from apps.territories.scoping import record_mentor_residence_change_if_paired
            record_mentor_residence_change_if_paired(
                user,
                request=self.context.get('request'),
                old_summary=old_desc,
                new_summary=new_desc,
            )

        return user


class AdminUserSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    island_display = serializers.CharField(source='get_island_display', read_only=True)
    gender_display = serializers.CharField(source='get_gender_display', read_only=True)
    origin_city_name = serializers.CharField(source='origin_city.name', read_only=True, default='')
    origin_island_code = serializers.SerializerMethodField()
    origin_island_name = serializers.SerializerMethodField()
    current_city_name = serializers.CharField(source='current_city.name', read_only=True, default='')
    territorial_scope = serializers.SerializerMethodField()
    trusted_devices_count = serializers.IntegerField(source='trusted_devices.count', read_only=True)
    avatar_display = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'role', 'role_display', 'gender', 'gender_display', 'birth_date',
            'phone', 'island', 'island_display',
            'city', 'origin_city', 'origin_city_name', 'origin_island_code',
            'origin_island_name', 'origin_verified', 'current_city', 'current_city_name',
            'territorial_scope',
            'email_verified', 'is_verified', 'is_active',
            'is_association_member', 'can_register_families', 'created_by',
            'safeguarding_signed', 'avatar_display',
            'is_staff', 'is_superuser',
            'date_joined', 'last_login', 'trusted_devices_count',
        ]
        read_only_fields = ['id', 'created_by', 'date_joined', 'last_login', 'is_superuser']

    def get_origin_island_code(self, obj):
        isl = obj.origin_island
        return isl.code if isl else ''

    def get_origin_island_name(self, obj):
        isl = obj.origin_island
        return isl.name if isl else ''

    def get_territorial_scope(self, obj):
        from apps.territories.scoping import get_user_territorial_scope
        return get_user_territorial_scope(obj).to_dict()

    def get_avatar_display(self, obj):
        return obj.effective_avatar

    def get_has_active_pairing(self, obj):
        has_volunteer_active = (
            getattr(obj, 'role', '') == User.Role.VOLUNTEER
            and obj.volunteer_pairings.filter(status='ACTIVE').exists()
        )
        if has_volunteer_active:
            return True
        if getattr(obj, 'role', '') == User.Role.STUDENT:
            try:
                stu = obj.student_profile
            except Exception:
                stu = None
            if stu and stu.pairings.filter(status='ACTIVE').exists():
                return True
        return False

    def get_identity_locked(self, obj):
        if obj.role in (User.Role.ADMIN, User.Role.TECH, User.Role.COORDINATOR) or obj.is_superuser:
            return False
        if bool(obj.is_verified):
            return True
        return self.get_has_active_pairing(obj)

import uuid
from rest_framework.validators import UniqueValidator

class RegisterSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(
        required=True,
        validators=[
            UniqueValidator(
                queryset=User.objects.all(),
                message="Cette adresse e-mail est déjà associée à un compte existant. Veuillez vous connecter."
            )
        ]
    )
    password = serializers.CharField(
        write_only=True,
        min_length=6,
        error_messages={
            'min_length': 'Le mot de passe doit comporter au moins 6 caractères.'
        }
    )
    username = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            'username', 'email', 'password', 'first_name', 'last_name',
            'role', 'gender', 'phone', 'island', 'city',
            'origin_city', 'current_city', 'bio'
        ]
        extra_kwargs = {
            'email': {
                'error_messages': {
                    'unique': 'Cette adresse e-mail est déjà associée à un compte existant. Veuillez vous connecter.'
                }
            },
            'first_name': {
                'required': True,
                'error_messages': {'required': 'Le prénom est obligatoire.'}
            },
            'last_name': {
                'required': True,
                'error_messages': {'required': 'Le nom de famille est obligatoire.'}
            }
        }

    def validate(self, attrs):
        email = attrs.get('email', '').strip().lower()
        attrs['email'] = email
        username = attrs.get('username', '').strip()
        if not username or User.objects.filter(username=username).exists():
            base = email.split('@')[0] if '@' in email else 'user'
            attrs['username'] = f"{base}_{uuid.uuid4().hex[:6]}"
        return attrs

    def create(self, validated_data):
        password = validated_data.pop('password')
        # S'assurer que le rôle créé est autorisé publiquement (PARENT, TEACHER, STUDENT, VOLUNTEER)
        role = validated_data.get('role', User.Role.PARENT)
        if role not in [User.Role.PARENT, User.Role.TEACHER, User.Role.STUDENT, User.Role.VOLUNTEER]:
            role = User.Role.PARENT
            validated_data['role'] = role

        user = User.objects.create_user(password=password, **validated_data)
        return user


class ContactChangeRequestSerializer(serializers.ModelSerializer):
    field_display = serializers.CharField(source='get_field_display', read_only=True)

    class Meta:
        model = ContactChangeRequest
        fields = [
            'id',
            'challenge_token',
            'field',
            'field_display',
            'new_value',
            'attempts',
            'created_at',
            'expires_at',
        ]
        read_only_fields = fields
