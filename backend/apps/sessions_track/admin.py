from django.contrib import admin
from .models import SessionReport, TutoringSession


class SessionReportInline(admin.StackedInline):
    model = SessionReport
    extra = 0


@admin.register(TutoringSession)
class TutoringSessionAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'pairing',
        'scheduled_at',
        'duration_minutes',
        'mode',
        'status',
        'day_reminder_sent_at',
        'post_session_reminder_sent_at',
    )
    list_filter = ('status', 'mode', 'scheduled_at')
    search_fields = ('title', 'pairing__student__anonymous_code', 'pairing__volunteer__email')
    inlines = [SessionReportInline]


@admin.register(SessionReport)
class SessionReportAdmin(admin.ModelAdmin):
    list_display = (
        'session',
        'attendance',
        'understanding_level',
        'liaison_note_updated',
        'admin_follow_up_status',
        'submitted_at',
    )
    list_filter = ('attendance', 'understanding_level', 'admin_follow_up_status', 'liaison_note_updated', 'submitted_at')
    search_fields = (
        'session__title',
        'session__pairing__student__anonymous_code',
        'session__pairing__volunteer__email',
        'improvement_suggestions',
        'admin_notes',
    )
    readonly_fields = ('submitted_at', 'admin_reviewed_by', 'admin_reviewed_at')
