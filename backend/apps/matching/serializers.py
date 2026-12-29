from rest_framework import serializers
from .models import Pairing, PairingHistory, LiaisonNote
from apps.pedagogy.serializers import StudentSerializer, SubjectSerializer
from apps.accounts.serializers import UserSerializer

class LiaisonNoteSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.get_full_name', read_only=True)
    author_role = serializers.CharField(source='author.get_role_display', read_only=True)

    class Meta:
        model = LiaisonNote
        fields = ['id', 'pairing', 'author', 'author_name', 'author_role', 'message', 'created_at']
        read_only_fields = ['id', 'pairing', 'author', 'created_at']

class PairingSerializer(serializers.ModelSerializer):
    student_details = StudentSerializer(source='student', read_only=True)
    volunteer_details = UserSerializer(source='volunteer', read_only=True)
    coordinator_details = UserSerializer(source='coordinator', read_only=True)
    subject_details = SubjectSerializer(source='subject', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    assignment_scope_display = serializers.CharField(source='get_assignment_scope_display', read_only=True)
    cross_territory_authorized_by_name = serializers.SerializerMethodField()
    origin_office_name = serializers.CharField(source='origin_office.name', read_only=True, default='')
    notes = LiaisonNoteSerializer(many=True, read_only=True)

    class Meta:
        model = Pairing
        fields = [
            'id', 'student', 'student_details', 'volunteer', 'volunteer_details',
            'coordinator', 'coordinator_details', 'subject', 'subject_details',
            'support_request', 'status', 'status_display', 'change_reason', 'start_date', 'end_date',
            'weekly_frequency', 'general_goals',
            'assignment_scope', 'assignment_scope_display',
            'is_cross_territory', 'cross_territory_authorized_by',
            'cross_territory_authorized_by_name', 'cross_territory_reason',
            'origin_office', 'origin_office_name',
            'notes', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'assignment_scope', 'is_cross_territory',
            'cross_territory_authorized_by', 'origin_office',
            'created_at', 'updated_at',
        ]

    def get_cross_territory_authorized_by_name(self, obj):
        if not obj.cross_territory_authorized_by_id:
            return ''
        return obj.cross_territory_authorized_by.get_full_name() or obj.cross_territory_authorized_by.email

class PairingHistorySerializer(serializers.ModelSerializer):
    performed_by_name = serializers.CharField(source='performed_by.get_full_name', read_only=True)

    class Meta:
        model = PairingHistory
        fields = '__all__'
