from rest_framework import serializers
from apps.matching.models import LiaisonNote
from apps.matching.serializers import PairingSerializer
from .models import SessionReport, TutoringSession


class SessionReportSerializer(serializers.ModelSerializer):
    attendance_display = serializers.CharField(source='get_attendance_display', read_only=True)
    understanding_level_display = serializers.CharField(source='get_understanding_level_display', read_only=True)
    admin_follow_up_status_display = serializers.CharField(
        source='get_admin_follow_up_status_display',
        read_only=True,
    )
    admin_reviewed_by_name = serializers.SerializerMethodField()
    encountered_issues_labels = serializers.SerializerMethodField()
    mentoring_positives_labels = serializers.SerializerMethodField()
    liaison_note_message = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        default='',
    )

    class Meta:
        model = SessionReport
        fields = [
            'id',
            'session',
            'attendance',
            'attendance_display',
            'duration_actual_minutes',
            'topics_covered',
            'exercises_done',
            'understanding_level',
            'understanding_level_display',
            'remaining_difficulties',
            'next_steps',
            'encountered_issues',
            'encountered_issues_labels',
            'mentoring_positives',
            'mentoring_positives_labels',
            'improvement_suggestions',
            'liaison_note_updated',
            'liaison_note_message',
            'admin_follow_up_status',
            'admin_follow_up_status_display',
            'admin_notes',
            'admin_reviewed_by',
            'admin_reviewed_by_name',
            'admin_reviewed_at',
            'submitted_at',
        ]
        read_only_fields = [
            'id',
            'admin_follow_up_status',
            'admin_notes',
            'admin_reviewed_by',
            'admin_reviewed_at',
            'submitted_at',
        ]

    def get_admin_reviewed_by_name(self, obj):
        reviewer = getattr(obj, 'admin_reviewed_by', None)
        if not reviewer:
            return ''
        return reviewer.get_full_name() or reviewer.username

    def get_encountered_issues_labels(self, obj):
        mapping = dict(SessionReport.ISSUE_CHOICES)
        return [mapping.get(code, code) for code in (obj.encountered_issues or [])]

    def get_mentoring_positives_labels(self, obj):
        mapping = dict(SessionReport.POSITIVE_CHOICES)
        return [mapping.get(code, code) for code in (obj.mentoring_positives or [])]

    def _validate_choice_list(self, value, allowed_dict, field_label):
        if value in (None, ''):
            return []
        if not isinstance(value, list):
            raise serializers.ValidationError(f'{field_label} doit être une liste.')
        cleaned = []
        for item in value:
            code = str(item).strip()
            if code not in allowed_dict:
                raise serializers.ValidationError(f"Choix invalide : « {code} ».")
            if code not in cleaned:
                cleaned.append(code)
        return cleaned

    def validate_encountered_issues(self, value):
        return self._validate_choice_list(value, dict(SessionReport.ISSUE_CHOICES), 'Problèmes rencontrés')

    def validate_mentoring_positives(self, value):
        return self._validate_choice_list(value, dict(SessionReport.POSITIVE_CHOICES), 'Points positifs')

    def create(self, validated_data):
        liaison_message = (validated_data.pop('liaison_note_message', '') or '').strip()
        if liaison_message:
            validated_data['liaison_note_updated'] = True
        issues = validated_data.get('encountered_issues') or []
        suggestions = (validated_data.get('improvement_suggestions') or '').strip()
        if issues or suggestions:
            validated_data['admin_follow_up_status'] = SessionReport.AdminFollowUpStatus.IN_REVIEW
        report = super().create(validated_data)

        if liaison_message:
            request = self.context.get('request')
            author = getattr(request, 'user', None) or report.session.pairing.volunteer
            note = LiaisonNote.objects.create(
                pairing=report.session.pairing,
                author=author,
                message=liaison_message,
            )
            from apps.core.emails import send_liaison_note_notification
            send_liaison_note_notification(note)

        return report


class SessionReportFeedbackAdminSerializer(serializers.ModelSerializer):
    """Vue coordination / admin pour examiner les retours de séance et prendre des notes."""

    session_title = serializers.CharField(source='session.title', read_only=True)
    scheduled_at = serializers.DateTimeField(source='session.scheduled_at', read_only=True)
    subject_name = serializers.CharField(source='session.pairing.subject.name', read_only=True)
    student_name = serializers.CharField(source='session.pairing.student.full_name', read_only=True)
    student_code = serializers.CharField(source='session.pairing.student.anonymous_code', read_only=True)
    volunteer_name = serializers.SerializerMethodField()
    volunteer_email = serializers.EmailField(source='session.pairing.volunteer.email', read_only=True)
    attendance_display = serializers.CharField(source='get_attendance_display', read_only=True)
    understanding_level_display = serializers.CharField(source='get_understanding_level_display', read_only=True)
    admin_follow_up_status_display = serializers.CharField(
        source='get_admin_follow_up_status_display',
        read_only=True,
    )
    admin_reviewed_by_name = serializers.SerializerMethodField()
    encountered_issues_labels = serializers.SerializerMethodField()
    mentoring_positives_labels = serializers.SerializerMethodField()

    class Meta:
        model = SessionReport
        fields = [
            'id',
            'session',
            'session_title',
            'scheduled_at',
            'subject_name',
            'student_name',
            'student_code',
            'volunteer_name',
            'volunteer_email',
            'attendance',
            'attendance_display',
            'duration_actual_minutes',
            'understanding_level',
            'understanding_level_display',
            'topics_covered',
            'remaining_difficulties',
            'next_steps',
            'encountered_issues',
            'encountered_issues_labels',
            'mentoring_positives',
            'mentoring_positives_labels',
            'improvement_suggestions',
            'liaison_note_updated',
            'admin_follow_up_status',
            'admin_follow_up_status_display',
            'admin_notes',
            'admin_reviewed_by_name',
            'admin_reviewed_at',
            'submitted_at',
        ]
        read_only_fields = [
            'id',
            'session',
            'attendance',
            'duration_actual_minutes',
            'understanding_level',
            'topics_covered',
            'remaining_difficulties',
            'next_steps',
            'encountered_issues',
            'mentoring_positives',
            'improvement_suggestions',
            'liaison_note_updated',
            'admin_reviewed_at',
            'submitted_at',
        ]

    def get_volunteer_name(self, obj):
        vol = getattr(obj.session.pairing, 'volunteer', None)
        if not vol:
            return ''
        return vol.get_full_name() or vol.username

    def get_admin_reviewed_by_name(self, obj):
        reviewer = getattr(obj, 'admin_reviewed_by', None)
        if not reviewer:
            return ''
        return reviewer.get_full_name() or reviewer.username

    def get_encountered_issues_labels(self, obj):
        mapping = dict(SessionReport.ISSUE_CHOICES)
        return [mapping.get(code, code) for code in (obj.encountered_issues or [])]

    def get_mentoring_positives_labels(self, obj):
        mapping = dict(SessionReport.POSITIVE_CHOICES)
        return [mapping.get(code, code) for code in (obj.mentoring_positives or [])]


class TutoringSessionSerializer(serializers.ModelSerializer):
    report = SessionReportSerializer(read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    mode_display = serializers.CharField(source='get_mode_display', read_only=True)
    pairing_details = PairingSerializer(source='pairing', read_only=True)

    class Meta:
        model = TutoringSession
        fields = [
            'id',
            'pairing',
            'pairing_details',
            'title',
            'scheduled_at',
            'duration_minutes',
            'mode',
            'mode_display',
            'location_or_link',
            'status',
            'status_display',
            'cancellation_reason',
            'day_reminder_sent_at',
            'post_session_reminder_sent_at',
            'report',
            'created_at',
        ]
        read_only_fields = ['id', 'day_reminder_sent_at', 'post_session_reminder_sent_at', 'created_at']
