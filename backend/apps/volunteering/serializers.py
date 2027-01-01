from django.utils import timezone
from rest_framework import serializers
from .models import VolunteerProfile, PublicMission, MissionApplication
from apps.pedagogy.serializers import SubjectSerializer
from apps.accounts.serializers import UserSerializer
from apps.pedagogy.models import Subject

class VolunteerProfileSerializer(serializers.ModelSerializer):
    user_details = UserSerializer(source='user', read_only=True)
    subjects_details = SubjectSerializer(source='subjects', many=True, read_only=True)
    subjects_ids = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Subject.objects.all(), write_only=True, source='subjects'
    )
    verification_status_display = serializers.CharField(source='get_verification_status_display', read_only=True)
    levels_can_teach_display = serializers.CharField(source='get_levels_can_teach_display', read_only=True)
    mentor_type_display = serializers.CharField(source='get_mentor_type_display', read_only=True)
    institution_type_display = serializers.CharField(source='get_institution_type_display', read_only=True)
    origin_city_name = serializers.CharField(source='origin_city.name', read_only=True, default='')
    origin_island_code = serializers.SerializerMethodField()
    origin_island_name = serializers.SerializerMethodField()
    current_city_name = serializers.CharField(source='current_city.name', read_only=True, default='')

    class Meta:
        model = VolunteerProfile
        fields = [
            'id', 'user', 'user_details', 'subjects', 'subjects_details',
            'subjects_ids', 'levels_can_teach', 'levels_can_teach_display',
            'languages', 'profession_or_studies', 'experience', 'availabilities',
            'hours_per_week', 'verification_status', 'verification_status_display',
            'verification_notes', 'is_available_for_new_student',
            'mentor_type', 'mentor_type_display',
            'institution_name', 'institution_type', 'institution_type_display',
            'institution_verified',
            'share_hours_with_institution', 'allow_bonus_attestation', 'consent_updated_at',
            'origin_city', 'origin_city_name', 'origin_island_code', 'origin_island_name',
            'origin_verified', 'origin_verified_at',
            'current_city', 'current_city_name',
            'created_at'
        ]
        read_only_fields = [
            'id', 'user', 'verification_status', 'verification_notes',
            'institution_verified', 'consent_updated_at',
            'origin_verified', 'origin_verified_at', 'created_at'
        ]

    def get_origin_island_code(self, obj):
        isl = obj.origin_island
        return isl.code if isl else ''

    def get_origin_island_name(self, obj):
        isl = obj.origin_island
        return isl.name if isl else ''

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if self.instance is not None and 'origin_city' in attrs:
            request = self.context.get('request')
            user = getattr(request, 'user', None) or self.instance.user
            is_coord_or_admin = bool(
                user and (getattr(user, 'role', '') in ('ADMIN', 'TECH', 'COORDINATOR') or user.is_superuser)
            )
            origin_locked = bool(self.instance.origin_verified or self.instance.user.origin_verified)
            if (
                origin_locked
                and attrs.get('origin_city') != self.instance.origin_city
                and not is_coord_or_admin
            ):
                raise serializers.ValidationError({
                    'origin_city': "Votre ville d'origine est déjà validée et ne peut être modifiée que par la coordination ou l'administration.",
                })
        return attrs

    def update(self, instance, validated_data):
        old_origin_city_id = instance.origin_city_id
        old_current_city_id = instance.current_city_id
        old_current_city_name = instance.current_city.name if old_current_city_id else ''
        old_institution_name = (instance.institution_name or '').strip()
        old_institution_type = instance.institution_type or ''
        old_share_hours = bool(instance.share_hours_with_institution)
        old_allow_bonus = bool(instance.allow_bonus_attestation)

        profile = super().update(instance, validated_data)

        inst_changed = (
            (profile.institution_name or '').strip() != old_institution_name
            or (profile.institution_type or '') != old_institution_type
        )
        if inst_changed and profile.institution_verified:
            profile.institution_verified = False
            profile.save(update_fields=['institution_verified'])

        consent_changed = (
            bool(profile.share_hours_with_institution) != old_share_hours
            or bool(profile.allow_bonus_attestation) != old_allow_bonus
        )
        if consent_changed:
            profile.consent_updated_at = timezone.now()
            profile.save(update_fields=['consent_updated_at'])
            request = self.context.get('request')
            if request is not None:
                try:
                    from apps.admin_dashboard.services import record_admin_audit
                    record_admin_audit(
                        request,
                        action='volunteering.institutional_consent.update',
                        target=f'volunteer_profile:#{profile.id}',
                        status='OK',
                        details=(
                            f'share_hours={profile.share_hours_with_institution}, '
                            f'allow_bonus={profile.allow_bonus_attestation}'
                        ),
                    )
                except Exception:
                    pass

        if 'origin_city' in validated_data and not profile.origin_verified and profile.origin_city_id != old_origin_city_id:
            profile.verification_status = VolunteerProfile.VerificationStatus.PENDING
            profile.origin_verified = False
            profile.save(update_fields=['verification_status', 'origin_verified'])

            profile.user.origin_city = profile.origin_city
            profile.user.origin_verified = False
            profile.user.save(update_fields=['origin_city', 'origin_verified'])

        if 'current_city' in validated_data:
            if profile.user.current_city_id != profile.current_city_id:
                profile.user.current_city = profile.current_city
                profile.user.save(update_fields=['current_city'])
            if profile.current_city_id != old_current_city_id:
                from apps.territories.scoping import record_mentor_residence_change_if_paired
                new_city_name = profile.current_city.name if profile.current_city_id else ''
                record_mentor_residence_change_if_paired(
                    profile.user,
                    request=self.context.get('request'),
                    old_summary=old_current_city_name,
                    new_summary=new_city_name,
                )

        return profile


class VolunteerProfileManageSerializer(VolunteerProfileSerializer):
    """Sérialiseur utilisé par les coordinateurs et admins pour valider/rejeter un bénévole."""

    class Meta(VolunteerProfileSerializer.Meta):
        read_only_fields = [
            'id',
            'user',
            'origin_verified_at',
            'share_hours_with_institution',
            'allow_bonus_attestation',
            'consent_updated_at',
            'created_at',
        ]

class PublicMissionSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    format_display = serializers.CharField(source='get_format_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    publisher_type_display = serializers.CharField(source='get_publisher_type_display', read_only=True)
    organization_type_display = serializers.CharField(source='get_organization_type_display', read_only=True)
    individual_role_display = serializers.CharField(source='get_individual_role_display', read_only=True)
    applications_count = serializers.SerializerMethodField()

    class Meta:
        model = PublicMission
        fields = [
            'id', 'title', 'publisher_type', 'publisher_type_display',
            'organization_type', 'organization_type_display',
            'individual_role', 'individual_role_display',
            'published_by', 'organization_name', 'organization_description',
            'contact_email', 'contact_phone', 'creator',
            'activity_type', 'target_public', 'subject', 'subject_name', 'school_level',
            'island', 'city', 'intervention_zone_details', 'format', 'format_display',
            'prerequisites', 'description', 'presentation_full', 'steps_to_join',
            'practical_details', 'benefits', 'expected_commitment', 'mentors_needed',
            'status', 'status_display', 'deadline', 'start_date', 'end_date',
            'created_at', 'applications_count'
        ]

    def get_applications_count(self, obj):
        annotated = getattr(obj, 'applications_count_annotated', None)
        if annotated is not None:
            return annotated
        return obj.applications.count()

class MissionApplicationSerializer(serializers.ModelSerializer):
    mission = serializers.PrimaryKeyRelatedField(
        queryset=PublicMission.objects.all(),
        error_messages={
            'does_not_exist': "Cette mission n'existe plus ou n'est plus disponible.",
        },
    )
    volunteer_name = serializers.CharField(source='volunteer.get_full_name', read_only=True)
    volunteer_email = serializers.EmailField(source='volunteer.email', read_only=True)
    volunteer_first_name = serializers.CharField(source='volunteer.first_name', read_only=True)
    volunteer_city = serializers.CharField(source='volunteer.city', read_only=True)
    mission_title = serializers.CharField(source='mission.title', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    motivation = serializers.CharField(required=False, allow_blank=True, default='')

    class Meta:
        model = MissionApplication
        fields = [
            'id', 'mission', 'mission_title', 'volunteer', 'volunteer_name',
            'volunteer_first_name', 'volunteer_email', 'volunteer_city',
            'motivation', 'availability_start', 'availability_end',
            'status', 'status_display', 'created_at'
        ]
        read_only_fields = ['id', 'volunteer', 'status', 'created_at']

    def validate(self, attrs):
        request = self.context.get('request')
        mission = attrs.get('mission')
        if mission and mission.status != PublicMission.Status.OPEN:
            raise serializers.ValidationError({
                'mission': "Cette mission n'est plus ouverte aux candidatures."
            })
        if request and request.user and request.user.is_authenticated and mission:
            if MissionApplication.objects.filter(mission=mission, volunteer=request.user).exists():
                raise serializers.ValidationError({
                    'detail': 'Vous avez déjà postulé à cette mission.'
                })
        motivation = (attrs.get('motivation') or '').strip()
        if not motivation:
            attrs['motivation'] = 'Candidature directe depuis mon profil mentor configuré.'
        else:
            attrs['motivation'] = motivation
        return attrs


class MissionApplicationManageSerializer(serializers.ModelSerializer):
    volunteer_name = serializers.CharField(source='volunteer.get_full_name', read_only=True)
    volunteer_email = serializers.EmailField(source='volunteer.email', read_only=True)
    mission_title = serializers.CharField(source='mission.title', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = MissionApplication
        fields = [
            'id', 'mission', 'mission_title', 'volunteer', 'volunteer_name',
            'volunteer_email', 'motivation', 'availability_start', 'availability_end',
            'status', 'status_display', 'created_at'
        ]
        read_only_fields = ['id', 'mission', 'volunteer', 'created_at']
