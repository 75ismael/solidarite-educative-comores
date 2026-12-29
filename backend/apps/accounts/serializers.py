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
            'safeguarding_signed', 'mentor_profile_completed',
            'avatar', 'avatar_url', 'avatar_display',
            'remove_avatar', 'bio', 'date_joined',
            'is_staff', 'is_superuser',
        ]
        read_only_fields = [
            'id', 'role', 'origin_verified', 'email_verified', 'is_verified',
            'is_association_member', 'can_register_families', 'created_by',
            'mentor_profile_completed', 'date_joined', 'is_staff', 'is_superuser',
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
            if (
                'origin_city' in attrs
                and self.instance.origin_verified
                and attrs.get('origin_city') != self.instance.origin_city
                and self.instance.role not in (User.Role.ADMIN, User.Role.TECH)
                and not self.instance.is_superuser
            ):
                raise serializers.ValidationError({
                    'origin_city': "Votre ville d'origine est déjà vérifiée et ne peut être modifiée que par un responsable autorisé.",
                })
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

        if remove_avatar:
            if instance.avatar:
                instance.avatar.delete(save=False)
            instance.avatar = None
            validated_data['avatar_url'] = ''
        elif new_avatar and instance.avatar and instance.avatar.name != new_avatar.name:
            instance.avatar.delete(save=False)

        return super().update(instance, validated_data)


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
