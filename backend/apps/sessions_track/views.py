from django.utils import timezone
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from apps.accounts.permissions import IsAdminOrCoordinator
from apps.core.emails import (
    send_session_feedback_admin_alert,
    send_session_scheduled_notification,
)
from .models import SessionReport, TutoringSession
from .serializers import (
    SessionReportFeedbackAdminSerializer,
    SessionReportSerializer,
    TutoringSessionSerializer,
)


def _is_coordinator_or_admin(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
    )


class TutoringSessionListCreateView(generics.ListCreateAPIView):
    serializer_class = TutoringSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        pairing = serializer.validated_data.get('pairing')
        user = self.request.user
        is_allowed = (
            _is_coordinator_or_admin(user)
            or (pairing and pairing.volunteer_id == user.id)
        )
        if not is_allowed:
            raise PermissionDenied("Vous n'êtes pas autorisé à planifier une séance pour ce binôme.")
        session = serializer.save()
        send_session_scheduled_notification(session)

    def get_queryset(self):
        user = self.request.user
        pairing_id = self.request.query_params.get('pairing_id')
        qs = TutoringSession.objects.select_related(
            'pairing__student',
            'pairing__volunteer',
            'pairing__subject',
        ).prefetch_related('report')
        if pairing_id:
            qs = qs.filter(pairing_id=pairing_id)

        if _is_coordinator_or_admin(user):
            return qs
        if user.role == 'VOLUNTEER':
            return qs.filter(pairing__volunteer=user)
        if user.role in ['PARENT', 'TEACHER']:
            return qs.filter(pairing__student__parent=user)
        return TutoringSession.objects.none()


class TutoringSessionDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = TutoringSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = TutoringSession.objects.select_related(
            'pairing__student',
            'pairing__volunteer',
            'pairing__subject',
        ).prefetch_related('report')
        if _is_coordinator_or_admin(user):
            return qs
        if user.role == 'VOLUNTEER':
            return qs.filter(pairing__volunteer=user)
        if user.role in ['PARENT', 'TEACHER']:
            return qs.filter(pairing__student__parent=user)
        return TutoringSession.objects.none()

    def perform_update(self, serializer):
        user = self.request.user
        session = serializer.instance
        if not (_is_coordinator_or_admin(user) or session.pairing.volunteer_id == user.id):
            raise PermissionDenied("Seul le bénévole assigné ou la coordination peut modifier cette séance.")
        serializer.save()


class SessionReportCreateView(generics.CreateAPIView):
    serializer_class = SessionReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        session = serializer.validated_data.get('session')
        user = self.request.user
        is_allowed = (
            _is_coordinator_or_admin(user)
            or (session and session.pairing.volunteer_id == user.id)
        )
        if not is_allowed:
            raise PermissionDenied("Seul le bénévole de cette séance ou la coordination peut soumettre ce bilan.")

        report = serializer.save()
        session.status = TutoringSession.Status.COMPLETED
        session.save(update_fields=['status'])
        send_session_feedback_admin_alert(report)


class SessionReportFeedbackListView(generics.ListAPIView):
    """Liste des comptes rendus et problèmes signalés pour suivi par les admins & coordinateurs."""

    serializer_class = SessionReportFeedbackAdminSerializer
    permission_classes = [IsAdminOrCoordinator]
    pagination_class = None

    def get_queryset(self):
        qs = SessionReport.objects.select_related(
            'session__pairing__student',
            'session__pairing__volunteer',
            'session__pairing__subject',
            'admin_reviewed_by',
        ).order_by('-submitted_at')
        follow_up = self.request.query_params.get('follow_up')
        if follow_up:
            qs = qs.filter(admin_follow_up_status=follow_up)
        only_flagged = self.request.query_params.get('only_flagged') in ('1', 'true')
        if only_flagged:
            qs = [
                r for r in qs
                if (r.encountered_issues or (r.improvement_suggestions or '').strip() or not r.liaison_note_updated)
            ]
        return qs


class SessionReportAdminNoteUpdateView(generics.RetrieveUpdateAPIView):
    """Permet aux admins et coordinateurs de prendre note et mettre à jour le suivi d'un bilan."""

    queryset = SessionReport.objects.select_related(
        'session__pairing__student',
        'session__pairing__volunteer',
        'session__pairing__subject',
        'admin_reviewed_by',
    )
    serializer_class = SessionReportFeedbackAdminSerializer
    permission_classes = [IsAdminOrCoordinator]

    def perform_update(self, serializer):
        extra = {
            'admin_reviewed_by': self.request.user,
            'admin_reviewed_at': timezone.now(),
        }
        if (
            'admin_notes' in serializer.validated_data
            and (serializer.validated_data.get('admin_notes') or '').strip()
            and 'admin_follow_up_status' not in serializer.validated_data
            and serializer.instance.admin_follow_up_status == SessionReport.AdminFollowUpStatus.NONE
        ):
            extra['admin_follow_up_status'] = SessionReport.AdminFollowUpStatus.IN_REVIEW
        serializer.save(**extra)
