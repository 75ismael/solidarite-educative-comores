from django.db.models import Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from apps.accounts.permissions import IsAdminOrCoordinator
from apps.admin_dashboard.services import record_admin_audit
from apps.core.pdf import generate_volunteer_certificate_pdf
from apps.core.throttling import WriteOnlyScopedRateThrottle
from apps.matching.models import Pairing
from apps.sessions_track.models import TutoringSession
from apps.territories.permissions import IsTerritorialValidator
from apps.territories.scoping import (
    can_manage_city,
    get_user_territorial_scope,
    scope_volunteer_profiles_queryset,
    validate_territorial_query_params,
)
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
        serializer = VolunteerProfileSerializer(profile, context={'request': request})
        return Response(serializer.data)

    def put(self, request):
        profile, _ = VolunteerProfile.objects.get_or_create(user=request.user)
        serializer = VolunteerProfileSerializer(
            profile, data=request.data, partial=True, context={'request': request}
        )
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
        scope = get_user_territorial_scope(user)
        if not scope.is_manager:
            validate_territorial_query_params(self.request, VolunteerProfile.objects.none())
            return VolunteerProfile.objects.none()

        qs = VolunteerProfile.objects.select_related(
            'user', 'origin_city__island', 'current_city__island'
        ).prefetch_related('subjects')
        qs = scope_volunteer_profiles_queryset(user, qs)
        qs = validate_territorial_query_params(self.request, qs, unassigned_prefix='')

        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(verification_status=status_param)
        return qs

from apps.core.emails import (
    send_volunteer_verified_notification,
    send_mission_application_confirmation,
    send_public_mission_confirmation,
)

class VolunteerProfileDetailView(generics.RetrieveUpdateAPIView):
    queryset = VolunteerProfile.objects.all()
    serializer_class = VolunteerProfileManageSerializer
    permission_classes = [IsAdminOrCoordinator]

    def get_queryset(self):
        qs = VolunteerProfile.objects.select_related('user', 'origin_city__island', 'current_city__island')
        return scope_volunteer_profiles_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        scope = get_user_territorial_scope(self.request.user)
        if not scope.can_validate_registrations:
            raise PermissionDenied("Vous n'êtes pas autorisé à valider ou modifier les dossiers mentors.")

        old_obj = self.get_object()
        old_status = old_obj.verification_status
        new_origin_city = serializer.validated_data.get('origin_city', old_obj.origin_city)
        if old_obj.origin_verified and new_origin_city != old_obj.origin_city and not scope.is_national:
            raise PermissionDenied("La ville d'origine vérifiée d'un mentor ne peut être modifiée que par l'administration nationale.")
        if not scope.is_national and new_origin_city is not None:
            if not can_manage_city(self.request.user, new_origin_city.id):
                raise PermissionDenied("Vous ne pouvez pas rattacher un mentor à une autre ville.")

        extra = {}
        new_status = serializer.validated_data.get('verification_status', old_status)
        if new_status == VolunteerProfile.VerificationStatus.VERIFIED and new_origin_city is not None and not old_obj.origin_verified:
            extra['origin_verified'] = True
            extra['origin_verified_by'] = self.request.user
            extra['origin_verified_at'] = timezone.now()

        profile = serializer.save(**extra)
        should_be_verified = profile.verification_status == VolunteerProfile.VerificationStatus.VERIFIED
        user_updates = []
        if profile.user.is_verified != should_be_verified:
            profile.user.is_verified = should_be_verified
            user_updates.append('is_verified')
        if profile.origin_city_id and profile.user.origin_city_id != profile.origin_city_id:
            profile.user.origin_city = profile.origin_city
            user_updates.append('origin_city')
        if profile.origin_verified and not profile.user.origin_verified:
            profile.user.origin_verified = True
            user_updates.append('origin_verified')
        if user_updates:
            profile.user.save(update_fields=user_updates)
        if old_status != VolunteerProfile.VerificationStatus.VERIFIED and should_be_verified:
            send_volunteer_verified_notification(profile)


class VolunteerValidateOriginView(APIView):
    """Valide un dossier mentor et vérifie sa ville d'origine dans le ressort territorial autorisé."""

    permission_classes = [IsTerritorialValidator]

    def post(self, request, pk):
        profile = scope_volunteer_profiles_queryset(
            request.user,
            VolunteerProfile.objects.select_related('user', 'origin_city__island'),
        ).filter(pk=pk).first()
        if not profile:
            return Response({'detail': 'Dossier mentor introuvable dans votre périmètre.'}, status=status.HTTP_404_NOT_FOUND)

        decision = (request.data.get('decision') or 'VERIFIED').strip().upper()
        if decision not in (
            VolunteerProfile.VerificationStatus.VERIFIED,
            VolunteerProfile.VerificationStatus.REJECTED,
        ):
            return Response({'detail': 'Décision invalide (VERIFIED ou REJECTED).'}, status=status.HTTP_400_BAD_REQUEST)

        origin_city_id = request.data.get('origin_city')
        if origin_city_id:
            from apps.territories.models import City
            city = City.objects.filter(pk=origin_city_id, is_active=True).first()
            if not city:
                return Response({'detail': "Ville d'origine introuvable."}, status=status.HTTP_404_NOT_FOUND)
            scope = get_user_territorial_scope(request.user)
            if not scope.is_national and not can_manage_city(request.user, city.id):
                raise PermissionDenied("Vous ne pouvez pas rattacher un mentor à une autre ville.")
            profile.origin_city = city

        if decision == VolunteerProfile.VerificationStatus.VERIFIED and not profile.origin_city_id:
            return Response(
                {'detail': "La ville d'origine du mentor doit être renseignée avant validation."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        old_status = profile.verification_status
        profile.verification_status = decision
        if decision == VolunteerProfile.VerificationStatus.VERIFIED:
            profile.origin_verified = True
            profile.origin_verified_by = request.user
            profile.origin_verified_at = now
        profile.save()

        profile.user.is_verified = decision == VolunteerProfile.VerificationStatus.VERIFIED
        profile.user.origin_city = profile.origin_city
        profile.user.origin_verified = profile.origin_verified
        profile.user.save(update_fields=['is_verified', 'origin_city', 'origin_verified'])

        if old_status != VolunteerProfile.VerificationStatus.VERIFIED and decision == VolunteerProfile.VerificationStatus.VERIFIED:
            send_volunteer_verified_notification(profile)

        record_admin_audit(
            request,
            action=f'volunteering.mentor.{decision.lower()}',
            target=profile.user.email,
            status='OK',
            details=f'origin_city={profile.origin_city.name if profile.origin_city else ""}',
        )
        return Response(VolunteerProfileManageSerializer(profile, context={'request': request}).data)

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
