from django.utils import timezone
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from apps.accounts.permissions import IsAdminOrCoordinator
from apps.core.emails import (
    send_session_feedback_admin_alert,
    send_session_scheduled_notification,
)
from apps.pedagogy.models import Student
from apps.territories.scoping import (
    get_user_territorial_scope,
    scope_sessions_queryset,
    scope_students_queryset,
    validate_territorial_query_params,
)
from .models import SessionReport, TutoringSession
from .serializers import (
    SessionReportFeedbackAdminSerializer,
    SessionReportSerializer,
    TutoringSessionSerializer,
)


def _is_coordinator_or_admin(user) -> bool:
    return get_user_territorial_scope(user).is_manager


class TutoringSessionListCreateView(generics.ListCreateAPIView):
    serializer_class = TutoringSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        pairing = serializer.validated_data.get('pairing')
        user = self.request.user
        scope = get_user_territorial_scope(user)
        is_allowed = (
            (pairing and pairing.volunteer_id == user.id)
            or (
                pairing
                and scope.is_manager
                and (
                    scope.is_national
                    or scope_students_queryset(
                        user, Student.objects.filter(pk=pairing.student_id)
                    ).exists()
                )
            )
        )
        if not is_allowed:
            raise PermissionDenied("Vous n'êtes pas autorisé à planifier une séance pour ce binôme.")
        session = serializer.save()
        send_session_scheduled_notification(session)

    def get_queryset(self):
        user = self.request.user
        pairing_id = self.request.query_params.get('pairing_id')
        qs = TutoringSession.objects.select_related(
            'pairing__student__origin_city__island',
            'pairing__volunteer',
            'pairing__subject',
        ).prefetch_related('report')
        if pairing_id:
            qs = qs.filter(pairing_id=pairing_id)
        qs = scope_sessions_queryset(user, qs)
        return validate_territorial_query_params(
            self.request,
            qs,
            island_field='pairing__student__origin_city__island_id',
            city_field='pairing__student__origin_city_id',
        )


class TutoringSessionDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = TutoringSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = TutoringSession.objects.select_related(
            'pairing__student__origin_city__island',
            'pairing__volunteer',
            'pairing__subject',
        ).prefetch_related('report')
        return scope_sessions_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        user = self.request.user
        session = serializer.instance
        is_mgr = _is_coordinator_or_admin(user) and scope_sessions_queryset(
            user, TutoringSession.objects.filter(pk=session.pk)
        ).exists()
        if not (is_mgr or session.pairing.volunteer_id == user.id):
            raise PermissionDenied("Seul le bénévole assigné ou la coordination territoriale peut modifier cette séance.")
        if 'pairing' in serializer.validated_data:
            new_pairing = serializer.validated_data.get('pairing')
            if new_pairing != session.pairing:
                if not (
                    get_user_territorial_scope(user).is_national
                    or (
                        is_mgr
                        and scope_students_queryset(
                            user, Student.objects.filter(pk=new_pairing.student_id)
                        ).exists()
                    )
                ):
                    raise PermissionDenied("Vous ne pouvez pas rattacher cette séance à un binôme hors ressort.")
        serializer.save()


class SessionReportCreateView(generics.CreateAPIView):
    serializer_class = SessionReportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        session = serializer.validated_data.get('session')
        user = self.request.user
        is_mgr = _is_coordinator_or_admin(user) and session and scope_sessions_queryset(
            user, TutoringSession.objects.filter(pk=session.pk)
        ).exists()
        is_allowed = is_mgr or (session and session.pairing.volunteer_id == user.id)
        if not is_allowed:
            raise PermissionDenied("Seul le bénévole de cette séance ou la coordination peut soumettre ce bilan.")

        report = serializer.save()
        session.status = TutoringSession.Status.COMPLETED
        session.save(update_fields=['status'])
        send_session_feedback_admin_alert(report)


class SessionReportFeedbackListView(generics.ListAPIView):
    """Liste des comptes rendus et problèmes signalés pour suivi par les admins & responsables territoriaux."""

    serializer_class = SessionReportFeedbackAdminSerializer
    permission_classes = [IsAdminOrCoordinator]
    pagination_class = None

    def get_queryset(self):
        allowed_sessions = scope_sessions_queryset(self.request.user, TutoringSession.objects.all())
        qs = SessionReport.objects.select_related(
            'session__pairing__student__origin_city__island',
            'session__pairing__volunteer',
            'session__pairing__subject',
            'admin_reviewed_by',
        ).filter(session__in=allowed_sessions).order_by('-submitted_at')
        qs = validate_territorial_query_params(
            self.request,
            qs,
            island_field='session__pairing__student__origin_city__island_id',
            city_field='session__pairing__student__origin_city_id',
        )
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
    """Permet aux admins et responsables territoriaux de prendre note et mettre à jour le suivi d'un bilan."""

    serializer_class = SessionReportFeedbackAdminSerializer
    permission_classes = [IsAdminOrCoordinator]

    def get_queryset(self):
        allowed_sessions = scope_sessions_queryset(self.request.user, TutoringSession.objects.all())
        return SessionReport.objects.select_related(
            'session__pairing__student__origin_city__island',
            'session__pairing__volunteer',
            'session__pairing__subject',
            'admin_reviewed_by',
        ).filter(session__in=allowed_sessions)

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
