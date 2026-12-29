from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from apps.admin_dashboard.services import record_admin_audit
from apps.matching.models import Pairing
from apps.pedagogy.models import Student
from apps.territories.scoping import (
    get_user_territorial_scope,
    scope_alerts_queryset,
    scope_pairings_queryset,
    scope_students_queryset,
    validate_territorial_query_params,
)
from .models import Alert, ConfidentialReport
from .serializers import (
    AlertSerializer,
    ConfidentialReportSerializer,
    PublicConfidentialReportCreateSerializer,
)

class AlertListCreateView(generics.ListCreateAPIView):
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = scope_alerts_queryset(self.request.user, Alert.objects.select_related('student', 'pairing__student'))
        validate_territorial_query_params(self.request, qs, island_field=None, city_field=None)

        island_id = self.request.query_params.get('island_id')
        city_id = self.request.query_params.get('city_id')
        if island_id and str(island_id).isdigit():
            isl = int(island_id)
            qs = qs.filter(
                Q(student__origin_city__island_id=isl)
                | Q(pairing__student__origin_city__island_id=isl)
            ).distinct()
        if city_id and str(city_id).isdigit():
            cid = int(city_id)
            qs = qs.filter(
                Q(student__origin_city_id=cid)
                | Q(pairing__student__origin_city_id=cid)
            ).distinct()

        status_param = self.request.query_params.get('resolved')
        if status_param is not None:
            is_resolved = status_param.lower() in ['true', '1']
            return qs.filter(is_resolved=is_resolved)
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        scope = get_user_territorial_scope(user)
        is_safeguarding = getattr(user, 'role', '') == 'SAFEGUARDING_OFFICER'
        student = serializer.validated_data.get('student')
        pairing = serializer.validated_data.get('pairing')

        if not (is_safeguarding or scope.is_national or scope.is_manager):
            raise PermissionDenied("Vous n'êtes pas autorisé à créer une alerte opérationnelle.")

        if pairing is not None and not (is_safeguarding or scope.is_national):
            if not scope_pairings_queryset(user, Pairing.objects.filter(pk=pairing.pk)).exists():
                raise PermissionDenied("Vous ne pouvez pas créer d'alerte pour un binôme hors de votre ressort territorial.")
            if student is None:
                student = pairing.student

        if student is not None and not (is_safeguarding or scope.is_national):
            if not scope_students_queryset(user, Student.objects.filter(pk=student.pk)).exists():
                raise PermissionDenied("Vous ne pouvez pas créer d'alerte pour un élève hors de votre ressort territorial.")

        extra = {}
        if student is not None and serializer.validated_data.get('student') is None:
            extra['student'] = student

        # Escalade automatique pour toute alerte sur un binôme intercommunal / interinsulaire
        if pairing is not None and pairing.is_cross_territory:
            severity = serializer.validated_data.get('severity', Alert.Severity.INFO)
            if pairing.assignment_scope == Pairing.AssignmentScope.INTERISLAND and severity == Alert.Severity.INFO:
                extra['severity'] = Alert.Severity.WARNING
            desc = serializer.validated_data.get('description', '')
            if '[INTER-TERRITORIAL]' not in desc:
                extra['description'] = f"[INTER-TERRITORIAL: {pairing.get_assignment_scope_display()}] {desc}".strip()

        alert = serializer.save(**extra)
        record_admin_audit(
            self.request,
            action='safeguarding.alert.create',
            target=f'alert:#{alert.id}',
            status='OK',
            details=f'severity={alert.severity}, cross_territory={bool(pairing and pairing.is_cross_territory)}',
        )


class AlertDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return scope_alerts_queryset(self.request.user, Alert.objects.select_related('student', 'pairing__student'))

    def perform_update(self, serializer):
        extra = {}
        if serializer.validated_data.get('is_resolved') and not serializer.instance.resolved_at:
            extra['resolved_at'] = timezone.now()
        updated = serializer.save(**extra)
        record_admin_audit(
            self.request,
            action='safeguarding.alert.update',
            target=f'alert:#{updated.id}',
            status='OK',
            details=f'resolved={updated.is_resolved}',
        )

from apps.core.emails import send_safeguarding_alert_notification

class PublicConfidentialReportCreateView(generics.CreateAPIView):
    """
    Endpoint réservé aux membres connectés (parent, bénévole, encadrant)
    permettant de déposer un signalement de manière sécurisée et confidentielle.
    """
    serializer_class = PublicConfidentialReportCreateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        user = self.request.user
        extra = {}
        if not serializer.validated_data.get('reporter_name'):
            full_name = f"{user.first_name} {user.last_name}".strip() or user.email
            extra['reporter_name'] = full_name
        if not serializer.validated_data.get('reporter_contact'):
            extra['reporter_contact'] = user.email or user.phone or ''
        report = serializer.save(**extra)
        send_safeguarding_alert_notification(report)

class ConfidentialReportListView(generics.ListAPIView):
    serializer_class = ConfidentialReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Accès strictement limité au Responsable de protection des mineurs et superuser
        user = self.request.user
        if user.role == 'SAFEGUARDING_OFFICER' or user.is_superuser:
            return ConfidentialReport.objects.all()
        return ConfidentialReport.objects.none()

class ConfidentialReportDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = ConfidentialReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'SAFEGUARDING_OFFICER' or user.is_superuser:
            return ConfidentialReport.objects.all()
        return ConfidentialReport.objects.none()
