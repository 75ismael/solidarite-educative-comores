from django.contrib import admin
from .models import City, Island, Office, OfficeUser, TerritorialReport


@admin.register(Island)
class IslandAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('code', 'name')


@admin.register(City)
class CityAdmin(admin.ModelAdmin):
    list_display = ('name', 'island', 'is_active', 'created_at')
    list_filter = ('island', 'is_active')
    search_fields = ('name', 'normalized_name')


@admin.register(Office)
class OfficeAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'office_type', 'island', 'city', 'is_active', 'created_at')
    list_filter = ('office_type', 'is_active', 'island')
    search_fields = ('code', 'name', 'email', 'city__name')


@admin.register(OfficeUser)
class OfficeUserAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'office',
        'title',
        'can_validate_registrations',
        'can_manage_municipal_offices',
        'can_assign_mentors',
        'can_authorize_cross_territory',
        'is_active',
    )
    list_filter = (
        'is_active',
        'can_validate_registrations',
        'can_manage_municipal_offices',
        'can_assign_mentors',
        'can_authorize_cross_territory',
        'office__office_type',
    )
    search_fields = ('user__email', 'user__first_name', 'user__last_name', 'office__name')


@admin.register(TerritorialReport)
class TerritorialReportAdmin(admin.ModelAdmin):
    list_display = ('title', 'office', 'recipient_office', 'period_label', 'status', 'submitted_at')
    list_filter = ('status', 'office__office_type')
    search_fields = ('title', 'period_label', 'office__name')
