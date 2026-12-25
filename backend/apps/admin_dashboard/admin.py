from django.contrib import admin
from .models import AdminAuditLog


@admin.register(AdminAuditLog)
class AdminAuditLogAdmin(admin.ModelAdmin):
    list_display = (
        'created_at',
        'actor_email',
        'actor_role',
        'action',
        'target',
        'http_method',
        'status_code',
        'status',
        'ip_address',
    )
    list_filter = ('status', 'actor_role', 'http_method', 'action')
    search_fields = ('actor_email', 'action', 'target', 'path', 'details', 'ip_address')
    readonly_fields = (
        'actor',
        'actor_email',
        'actor_role',
        'action',
        'target',
        'http_method',
        'path',
        'status_code',
        'status',
        'details',
        'ip_address',
        'created_at',
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
