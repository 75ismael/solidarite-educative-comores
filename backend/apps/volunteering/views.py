from django.db.models import Count, Q
from django.http import HttpResponse
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from apps.accounts.permissions import IsAdminOrCoordinator
from apps.core.pdf import generate_volunteer_certificate_pdf
from apps.core.throttling import WriteOnlyScopedRateThrottle
from apps.matching.models import Pairing
from apps.sessions_track.models import TutoringSession
from .models import VolunteerProfile, PublicMission, MissionApplication
from .serializers import (
    VolunteerProfileSerializer,
    VolunteerProfileManageSerializer,
    PublicMissionSerializer,
    MissionApplicationSerializer,
    MissionApplicationManageSerializer,
)

class VolunteerProfileMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile, _ = VolunteerProfile.objects.get_or_create(user=request.user)
        serializer = VolunteerProfileSerializer(profile)
        return Response(serializer.data)

    def put(self, request):
        profile, _ = VolunteerProfile.objects.get_or_create(user=request.user)
        serializer = VolunteerProfileSerializer(profile, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class VolunteerProfileListView(generics.ListAPIView):
    queryset = VolunteerProfile.objects.all()
    serializer_class = VolunteerProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff:
            status_param = self.request.query_params.get('status')
            if status_param:
                return VolunteerProfile.objects.filter(verification_status=status_param)
            return VolunteerProfile.objects.all()
        return VolunteerProfile.objects.none()

from apps.core.emails import (
    send_volunteer_verified_notification,
    send_mission_application_confirmation,
    send_public_mission_confirmation,
)

class VolunteerProfileDetailView(generics.RetrieveUpdateAPIView):
    queryset = VolunteerProfile.objects.all()
    serializer_class = VolunteerProfileManageSerializer
    permission_classes = [IsAdminOrCoordinator]

    def perform_update(self, serializer):
        old_status = self.get_object().verification_status
        profile = serializer.save()
        should_be_verified = profile.verification_status == VolunteerProfile.VerificationStatus.VERIFIED
        if profile.user.is_verified != should_be_verified:
            profile.user.is_verified = should_be_verified
            profile.user.save(update_fields=['is_verified'])
        if old_status != VolunteerProfile.VerificationStatus.VERIFIED and should_be_verified:
            send_volunteer_verified_notification(profile)

def _is_mission_manager(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
    )


class IsMissionManagerOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return _is_mission_manager(request.user)


class PublicMissionListView(generics.ListCreateAPIView):
    serializer_class = PublicMissionSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AnonRateThrottle, UserRateThrottle, WriteOnlyScopedRateThrottle]
    throttle_scope = 'public_submit'

    def get_queryset(self):
        user = self.request.user
        include_inactive = self.request.query_params.get('include_inactive') in ('1', 'true')
        qs = PublicMission.objects.select_related('subject', 'creator').annotate(
            applications_count_annotated=Count('applications')
        ).order_by('-created_at', '-id')
        if _is_mission_manager(user) and include_inactive:
            return qs
        return qs.filter(status=PublicMission.Status.OPEN)

    def perform_create(self, serializer):
        user = self.request.user
        is_mgr = _is_mission_manager(user)
        save_kwargs = {}
        if user and user.is_authenticated:
            save_kwargs['creator'] = user
        if not is_mgr:
            # Toute soumission publique passe par une file de modération avant publication.
            save_kwargs['status'] = PublicMission.Status.PENDING
        mission = serializer.save(**save_kwargs)
        send_public_mission_confirmation(mission)


class PublicMissionDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PublicMissionSerializer
    permission_classes = [IsMissionManagerOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        qs = PublicMission.objects.select_related('subject', 'creator').annotate(
            applications_count_annotated=Count('applications')
        ).order_by('-created_at', '-id')
        if _is_mission_manager(user):
            return qs
        if user and user.is_authenticated:
            return qs.filter(Q(status=PublicMission.Status.OPEN) | Q(creator=user))
        return qs.filter(status=PublicMission.Status.OPEN)

class MissionApplicationListCreateView(generics.ListCreateAPIView):
    serializer_class = MissionApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        mission_id = self.request.query_params.get('mission_id')
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff:
            qs = MissionApplication.objects.all()
        else:
            qs = MissionApplication.objects.filter(volunteer=user)
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs

    def perform_create(self, serializer):
        application = serializer.save(volunteer=self.request.user)
        send_mission_application_confirmation(application)


class MissionApplicationDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = MissionApplication.objects.all()
    serializer_class = MissionApplicationManageSerializer
    permission_classes = [IsMissionManagerOrReadOnly]


class VolunteerCertificatePDFView(APIView):
    """Génère et retourne en PDF l'attestation officielle d'engagement citoyen du bénévole."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        sessions = (
            TutoringSession.objects.filter(
                pairing__volunteer=user,
                status=TutoringSession.Status.COMPLETED,
            )
            .select_related('report', 'pairing__subject')
        )

        total_minutes = 0
        completed_count = 0
        for session in sessions:
            completed_count += 1
            report = getattr(session, 'report', None)
            actual = getattr(report, 'duration_actual_minutes', None) if report else None
            total_minutes += actual or session.duration_minutes or 90

        subjects = list(
            Pairing.objects.filter(volunteer=user, subject__isnull=False)
            .values_list('subject__name', flat=True)
            .distinct()
        )
        if not subjects:
            profile = VolunteerProfile.objects.filter(user=user).prefetch_related('subjects').first()
            if profile:
                subjects = list(profile.subjects.values_list('name', flat=True))

        full_name = f'{user.first_name} {user.last_name}'.strip() or user.email
        pdf_bytes = generate_volunteer_certificate_pdf(
            full_name=full_name,
            email=user.email,
            user_id=user.id,
            total_minutes=total_minutes,
            completed_sessions=completed_count,
            subjects=subjects,
        )
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="attestation-engagement-jementore.pdf"'
        return response
