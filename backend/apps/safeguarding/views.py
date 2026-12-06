from rest_framework import generics, permissions, status
from rest_framework.response import Response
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
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER'] or user.is_staff:
            status_param = self.request.query_params.get('resolved')
            if status_param is not None:
                is_resolved = status_param.lower() in ['true', '1']
                return Alert.objects.filter(is_resolved=is_resolved)
            return Alert.objects.all()
        return Alert.objects.none()

class AlertDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER'] or user.is_staff:
            return Alert.objects.all()
        return Alert.objects.none()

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
