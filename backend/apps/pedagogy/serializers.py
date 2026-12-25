from rest_framework import serializers
from .models import Subject, Student, SupportRequest, LearningObjective

class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = '__all__'

class StudentSerializer(serializers.ModelSerializer):
    school_level_display = serializers.CharField(source='get_school_level_display', read_only=True)
    island_display = serializers.CharField(source='get_island_display', read_only=True)
    full_name = serializers.CharField(read_only=True)
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Student
        fields = [
            'id', 'anonymous_code', 'first_name', 'last_name', 'full_name',
            'birth_year', 'school_level', 'school_level_display',
            'grade', 'island', 'island_display', 'city', 'school_name',
            'school_year', 'parent', 'created_by', 'created_by_name',
            'parental_consent_granted', 'consent_date', 'created_at'
        ]
        read_only_fields = [
            'id', 'anonymous_code', 'full_name', 'created_by',
            'created_by_name', 'consent_date', 'created_at',
        ]

    def get_created_by_name(self, obj):
        if not obj.created_by_id:
            return ''
        return obj.created_by.get_full_name() or obj.created_by.email

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        user = getattr(request, 'user', None)

        can_view_identity = False
        if user and user.is_authenticated:
            is_parent = instance.parent_id == user.id
            is_creator = instance.created_by_id == user.id
            is_staff = (
                user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER']
                or user.is_staff
                or user.is_superuser
            )
            is_assigned_volunteer = instance.pairings.filter(volunteer_id=user.id).exists()
            can_view_identity = is_parent or is_creator or is_staff or is_assigned_volunteer

        if not can_view_identity:
            data['first_name'] = f"Élève {instance.anonymous_code}"
            data['last_name'] = ''
            data['full_name'] = f"Élève {instance.anonymous_code}"
        return data

class SupportRequestSerializer(serializers.ModelSerializer):
    student_details = StudentSerializer(source='student', read_only=True)
    subjects_details = SubjectSerializer(source='subjects', many=True, read_only=True)
    subjects_ids = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Subject.objects.all(), write_only=True, source='subjects'
    )
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    urgency_display = serializers.CharField(source='get_urgency_display', read_only=True)
    format_preference_display = serializers.CharField(source='get_format_preference_display', read_only=True)
    intake_channel_display = serializers.CharField(source='get_intake_channel_display', read_only=True)
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = SupportRequest
        fields = [
            'id', 'student', 'student_details', 'requested_by',
            'created_by', 'created_by_name',
            'intake_channel', 'intake_channel_display',
            'subjects', 'subjects_details', 'subjects_ids',
            'difficulties_description', 'pedagogical_goals',
            'format_preference', 'format_preference_display',
            'availabilities', 'urgency', 'urgency_display',
            'status', 'status_display', 'coordinator_notes',
            'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'requested_by', 'created_by', 'created_by_name',
            'intake_channel_display', 'created_at', 'updated_at',
        ]

    def get_created_by_name(self, obj):
        if not obj.created_by_id:
            return ''
        return obj.created_by.get_full_name() or obj.created_by.email

class LearningObjectiveSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = LearningObjective
        fields = '__all__'
