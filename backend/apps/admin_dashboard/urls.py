from django.urls import path
from .views import (
    ActivityView,
    AuditLogListView,
    LogsView,
    ServerStatsView,
    ServiceActionView,
    ServicesView,
)

urlpatterns = [
    path('stats/', ServerStatsView.as_view(), name='admin_stats'),
    path('services/', ServicesView.as_view(), name='admin_services'),
    path('logs/', LogsView.as_view(), name='admin_logs'),
    path('activity/', ActivityView.as_view(), name='admin_activity'),
    path('action/', ServiceActionView.as_view(), name='admin_service_action'),
    path('audit/', AuditLogListView.as_view(), name='admin_audit_logs'),
]
