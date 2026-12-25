from django.db.models import Q
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminOrTech

from .models import AdminAuditLog
from .services import (
    collect_platform_activity,
    collect_server_stats,
    execute_service_action,
    list_systemd_services,
    read_logs,
    record_admin_audit,
    serialize_audit_log,
)


class ServerStatsView(APIView):
    """CPU, RAM, disque, uptime, charge et latence base de données."""

    permission_classes = [IsAdminOrTech]

    def get(self, request):
        return Response(collect_server_stats())


class ServicesView(APIView):
    """État des services systemd (Gunicorn/Bénévolat, Nginx, PostgreSQL)."""

    permission_classes = [IsAdminOrTech]

    def get(self, request):
        return Response(list_systemd_services())


class LogsView(APIView):
    """Consultation sécurisée des logs (?source=journal|app|nginx_error|nginx_access&lines=100&level=ERROR)."""

    permission_classes = [IsAdminOrTech]

    def get(self, request):
        try:
            lines_count = int(request.query_params.get('lines', 100))
        except ValueError:
            lines_count = 100
        source = request.query_params.get('source', 'journal')
        level = request.query_params.get('level', '')
        service = request.query_params.get('service', '')
        return Response(read_logs(source=source, lines_count=lines_count, level=level, service=service))


class ActivityView(APIView):
    """Vue d'ensemble 360° de l'activité plateforme, sécurité, CMS, finances et audit."""

    permission_classes = [IsAdminOrTech]

    def get(self, request):
        return Response(collect_platform_activity())


class ServiceActionView(APIView):
    """Actions autorisées sur liste blanche : restart / reload d'un service systemd."""

    permission_classes = [IsAdminOrTech]

    def post(self, request):
        service = str(request.data.get('service') or '').strip()
        action = str(request.data.get('action') or '').strip()
        ok, output = execute_service_action(service, action)
        record_admin_audit(
            request,
            action=f'service.{action or "invalid"}',
            target=service or 'unknown',
            status='OK' if ok else 'ERROR',
            details=output,
        )
        http_status = status.HTTP_200_OK if ok else (
            status.HTTP_400_BAD_REQUEST if 'non autorisé' in output.lower() else status.HTTP_500_INTERNAL_SERVER_ERROR
        )
        return Response({'ok': ok, 'output': output}, status=http_status)


class AuditLogListView(APIView):
    """Historique global des manipulations et actions sur l'ensemble de la plateforme."""

    permission_classes = [IsAdminOrTech]

    def get(self, request):
        try:
            limit = min(max(int(request.query_params.get('limit', 100)), 10), 300)
        except ValueError:
            limit = 100

        qs = AdminAuditLog.objects.all()
        role_param = (request.query_params.get('role') or '').strip().upper()
        if role_param and role_param != 'ALL':
            qs = qs.filter(actor_role=role_param)

        status_param = (request.query_params.get('status') or '').strip().upper()
        if status_param in ('OK', 'ERROR'):
            qs = qs.filter(status=status_param)

        query = (request.query_params.get('q') or '').strip()
        if query:
            qs = qs.filter(
                Q(actor_email__icontains=query)
                | Q(action__icontains=query)
                | Q(target__icontains=query)
                | Q(details__icontains=query)
                | Q(path__icontains=query)
                | Q(ip_address__icontains=query)
            )

        logs = [serialize_audit_log(log) for log in qs[:limit]]
        return Response({'results': logs})
