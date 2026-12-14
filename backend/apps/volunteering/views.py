from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import IsAdminOrCoordinator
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

class IsMissionManagerOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
        )


class PublicMissionListView(generics.ListCreateAPIView):
    serializer_class = PublicMissionSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        user = self.request.user
        include_inactive = self.request.query_params.get('include_inactive') in ('1', 'true')
        is_manager = bool(
            user
            and user.is_authenticated
            and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
        )
        if is_manager and include_inactive:
            return PublicMission.objects.all()
        return PublicMission.objects.filter(status=PublicMission.Status.OPEN)

    def perform_create(self, serializer):
        if self.request.user.is_authenticated:
            mission = serializer.save(creator=self.request.user)
        else:
            mission = serializer.save()
        send_public_mission_confirmation(mission)


class PublicMissionDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = PublicMission.objects.all()
    serializer_class = PublicMissionSerializer
    permission_classes = [IsMissionManagerOrReadOnly]

class MissionApplicationListCreateView(generics.ListCreateAPIView):
    serializer_class = MissionApplicationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff:
            mission_id = self.request.query_params.get('mission_id')
            if mission_id:
                return MissionApplication.objects.filter(mission_id=mission_id)
            return MissionApplication.objects.all()
        return MissionApplication.objects.filter(volunteer=user)

    def perform_create(self, serializer):
        application = serializer.save(volunteer=self.request.user)
        send_mission_application_confirmation(application)


class MissionApplicationDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = MissionApplication.objects.all()
    serializer_class = MissionApplicationManageSerializer
    permission_classes = [IsMissionManagerOrReadOnly]
