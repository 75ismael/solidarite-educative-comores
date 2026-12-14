from django.contrib import admin
from .models import AdminAuditLog


@admin.register(AdminAuditLog)
class AdminAuditLogAdmin(admin.ModelAdmin):
    list_display = ('created_at', 'actor_email', 'action', 'target', 'status', 'ip_address')
    list_filter = ('status', 'action')
    search_fields = ('actor_email', 'action', 'target', 'details')
    readonly_fields = ('actor', 'actor_email', 'action', 'target', 'status', 'details', 'ip_address', 'created_at')

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
