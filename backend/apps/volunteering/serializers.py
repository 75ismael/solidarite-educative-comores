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
            'origin_city', 'origin_city_name', 'origin_island_code', 'origin_island_name',
            'origin_verified', 'origin_verified_at',
            'current_city', 'current_city_name',
            'created_at'
        ]
        read_only_fields = [
            'id', 'user', 'verification_status', 'verification_notes',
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
            user = getattr(request, 'user', None)
            is_nat_admin = bool(
                user and (getattr(user, 'role', '') in ('ADMIN', 'TECH') or user.is_superuser)
            )
            if (
                self.instance.origin_verified
                and attrs.get('origin_city') != self.instance.origin_city
                and not is_nat_admin
            ):
                raise serializers.ValidationError({
                    'origin_city': "Votre ville d'origine est déjà vérifiée et ne peut être modifiée que par l'administration nationale.",
                })
        return attrs

    def update(self, instance, validated_data):
        profile = super().update(instance, validated_data)
        if 'origin_city' in validated_data and not profile.origin_verified:
            profile.user.origin_city = profile.origin_city
            profile.user.save(update_fields=['origin_city'])
        if 'current_city' in validated_data:
            profile.user.current_city = profile.current_city
            profile.user.save(update_fields=['current_city'])
        return profile


class VolunteerProfileManageSerializer(VolunteerProfileSerializer):
    """Sérialiseur utilisé par les coordinateurs et admins pour valider/rejeter un bénévole."""

    class Meta(VolunteerProfileSerializer.Meta):
        read_only_fields = ['id', 'user', 'origin_verified_at', 'created_at']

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
