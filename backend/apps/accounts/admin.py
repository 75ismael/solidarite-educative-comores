from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import (
    ContactChangeRequest,
    EmailConfirmationToken,
    LoginOTP,
    PasswordResetToken,
    TrustedDevice,
    User,
)

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('email', 'username', 'first_name', 'last_name', 'role', 'island', 'email_verified', 'is_verified', 'can_register_families', 'safeguarding_signed', 'is_staff')
    list_filter = ('role', 'gender', 'island', 'email_verified', 'is_verified', 'can_register_families', 'safeguarding_signed', 'is_staff', 'is_active')
    search_fields = ('email', 'username', 'first_name', 'last_name', 'city')
    ordering = ('-date_joined',)
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Profil & Rôle Solidaire', {
            'fields': (
                'role',
                'gender',
                'phone',
                'island',
                'city',
                'email_verified',
                'is_verified',
                'is_association_member',
                'can_register_families',
                'created_by',
                'safeguarding_signed',
                'avatar',
                'avatar_url',
                'bio',
            )
        }),
    )


@admin.register(EmailConfirmationToken)
class EmailConfirmationTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'token', 'created_at', 'expires_at', 'used_at')
    search_fields = ('user__email', 'token')
    readonly_fields = ('token', 'created_at')


@admin.register(TrustedDevice)
class TrustedDeviceAdmin(admin.ModelAdmin):
    list_display = ('user', 'device_id', 'ip_address', 'last_used_at', 'created_at')
    search_fields = ('user__email', 'device_id', 'ip_address')
    readonly_fields = ('last_used_at', 'created_at')


@admin.register(LoginOTP)
class LoginOTPAdmin(admin.ModelAdmin):
    list_display = ('user', 'code', 'attempts', 'created_at', 'expires_at', 'used_at')
    search_fields = ('user__email', 'challenge_token')
    readonly_fields = ('challenge_token', 'created_at')


@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'token', 'created_at', 'expires_at', 'used_at')
    search_fields = ('user__email', 'token')
    readonly_fields = ('token', 'created_at')


@admin.register(ContactChangeRequest)
class ContactChangeRequestAdmin(admin.ModelAdmin):
    list_display = ('user', 'field', 'new_value', 'attempts', 'created_at', 'expires_at', 'verified_at')
    list_filter = ('field',)
    search_fields = ('user__email', 'new_value', 'challenge_token')
    readonly_fields = ('challenge_token', 'created_at')
