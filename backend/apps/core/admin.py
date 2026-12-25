from django.contrib import admin
from django.utils import timezone
from django.utils.html import format_html

from .models import AnnouncementPopup


@admin.register(AnnouncementPopup)
class AnnouncementPopupAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'is_active',
        'status_preview',
        'target_audience',
        'frequency',
        'priority',
        'start_at',
        'end_at',
        'updated_at',
    )
    list_filter = ('is_active', 'target_audience', 'frequency')
    list_editable = ('is_active', 'priority')
    search_fields = ('title', 'message', 'cta_label', 'cta_url')
    readonly_fields = ('updated_at', 'quick_preview')
    fieldsets = (
        (
            'Contenu du pop-up',
            {
                'fields': ('title', 'message', 'cta_label', 'cta_url'),
            },
        ),
        (
            'Ciblage & planification',
            {
                'fields': ('is_active', 'target_audience', 'frequency', 'priority', 'start_at', 'end_at'),
            },
        ),
        (
            'Aperçu rapide & suivi',
            {
                'fields': ('quick_preview', 'updated_at'),
            },
        ),
    )

    @admin.display(description='Visibilité')
    def status_preview(self, obj):
        now = timezone.now()
        if not obj.is_active:
            return format_html(
                '<span style="background:#f1f5f9;color:#475569;padding:2px 8px;border-radius:999px;font-weight:600;">Inactif</span>'
            )
        if obj.start_at and obj.start_at > now:
            return format_html(
                '<span style="background:#fef3c7;color:#92400e;padding:2px 8px;border-radius:999px;font-weight:600;">Programmé</span>'
            )
        if obj.end_at and obj.end_at < now:
            return format_html(
                '<span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:999px;font-weight:600;">Expiré</span>'
            )
        return format_html(
            '<span style="background:#d1fae5;color:#065f46;padding:2px 8px;border-radius:999px;font-weight:600;">En ligne</span>'
        )

    @admin.display(description='Prévisualisation rapide')
    def quick_preview(self, obj):
        if not obj or not obj.pk:
            return 'Enregistrez le pop-up pour afficher sa prévisualisation.'
        cta_html = ''
        if obj.cta_label and obj.cta_url:
            cta_html = format_html(
                '<div style="margin-top:12px;"><span style="display:inline-block;padding:8px 18px;border-radius:999px;'
                'background:#0E7C86;color:#fff;font-weight:700;font-size:12px;">{}</span>'
                '<span style="margin-left:8px;color:#64748b;font-size:11px;">→ {}</span></div>',
                obj.cta_label,
                obj.cta_url,
            )
        return format_html(
            '<div style="max-width:460px;background:#fff;border:1px solid #cbd5e1;border-top:4px solid #0E7C86;'
            'border-radius:14px;padding:16px 18px;box-shadow:0 8px 24px rgba(18,53,91,0.08);">'
            '<div style="font-weight:800;font-size:15px;color:#12355B;margin-bottom:6px;">{}</div>'
            '<div style="font-size:13px;line-height:1.5;color:#334155;white-space:pre-line;">{}</div>'
            '{}</div>',
            obj.title,
            obj.message,
            cta_html,
        )
