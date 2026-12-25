from django.contrib import admin
from django.utils.html import format_html
from .models import (
    PageContent,
    Article,
    KeyMetric,
    Testimonial,
    FAQItem,
    ContactMessage,
    Partner,
    Milestone,
    SiteStatus,
    SiteSettings,
    BoardMember,
    HeroSlide,
    EmailCampaign,
    AutomatedEmailRule,
    AutomatedEmailDispatchLog,
)

@admin.register(PageContent)
class PageContentAdmin(admin.ModelAdmin):
    list_display = ('title', 'slug', 'is_published', 'updated_at')
    list_filter = ('is_published',)
    search_fields = ('title', 'slug', 'content')
    prepopulated_fields = {'slug': ('title',)}

@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'author_name', 'is_published', 'published_at')
    list_filter = ('category', 'is_published', 'published_at')
    search_fields = ('title', 'excerpt', 'content')
    prepopulated_fields = {'slug': ('title',)}

@admin.register(KeyMetric)
class KeyMetricAdmin(admin.ModelAdmin):
    list_display = ('label', 'value', 'icon', 'order', 'is_active')
    list_editable = ('value', 'order', 'is_active')

@admin.register(Testimonial)
class TestimonialAdmin(admin.ModelAdmin):
    list_display = ('photo_preview', 'name', 'role', 'role_type', 'mission', 'rating', 'location', 'is_featured', 'is_published', 'order', 'created_at')
    list_filter = ('role_type', 'is_featured', 'is_published', 'rating', 'mission')
    list_editable = ('is_featured', 'is_published', 'rating', 'order')
    search_fields = ('name', 'role', 'quote', 'location')
    raw_id_fields = ('mission',)

    def photo_preview(self, obj):
        url = ''
        if obj.photo:
            url = obj.photo.url
        elif obj.avatar_url:
            url = obj.avatar_url
        if url:
            return format_html('<img src="{}" style="width: 36px; height: 36px; object-fit: cover; border-radius: 9999px; box-shadow: 0 1px 3px rgba(0,0,0,0.2);" />', url)
        return '—'
    photo_preview.short_description = 'Photo'

@admin.register(FAQItem)
class FAQItemAdmin(admin.ModelAdmin):
    list_display = ('question', 'category', 'order', 'is_published')
    list_editable = ('order', 'is_published')
    list_filter = ('category', 'is_published')

@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ('subject', 'name', 'email', 'phone', 'is_addressed', 'created_at')
    list_filter = ('is_addressed', 'created_at')
    search_fields = ('name', 'email', 'subject', 'message')
    list_editable = ('is_addressed',)

from django.utils.html import format_html

@admin.register(Partner)
class PartnerAdmin(admin.ModelAdmin):
    list_display = ('logo_preview', 'name', 'category', 'status_badge', 'contact_name', 'contact_email', 'order', 'is_active', 'created_at')
    list_display_links = ('logo_preview', 'name')
    list_editable = ('order', 'is_active')
    list_filter = ('is_active', 'category', 'created_at')
    search_fields = ('name', 'description', 'website_url', 'contact_name', 'contact_email')
    actions = ['make_active', 'make_inactive']

    @admin.display(description='Logo')
    def logo_preview(self, obj):
        url = obj.logo.url if obj.logo else (obj.logo_url or '').strip()
        if url:
            return format_html(
                '<img src="{}" style="width: 48px; height: 32px; object-fit: contain; background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 2px;" />',
                url,
            )
        return '—'

    @admin.display(description='Statut Affichage')
    def status_badge(self, obj):
        if obj.is_active:
            return format_html(
                '<span style="background-color: #d1fae5; color: #065f46; font-weight: bold; padding: 3px 8px; border-radius: 6px;">'
                '✅ En ligne / Affiché</span>'
            )
        return format_html(
            '<span style="background-color: #fef3c7; color: #92400e; font-weight: bold; padding: 3px 8px; border-radius: 6px;">'
            '⏳ En attente validation admin</span>'
        )

    @admin.action(description="✅ Valider et afficher sur le site")
    def make_active(self, request, queryset):
        count = queryset.update(is_active=True)
        self.message_user(request, f"{count} entreprise(s) validée(s) et affichée(s) sur le site avec succès.")

    @admin.action(description="⏸️ Désactiver / Masquer du site")
    def make_inactive(self, request, queryset):
        count = queryset.update(is_active=False)
        self.message_user(request, f"{count} entreprise(s) masquée(s) du site.")

@admin.register(Milestone)
class MilestoneAdmin(admin.ModelAdmin):
    list_display = ('year', 'title', 'tag', 'order', 'is_active', 'created_at')
    list_editable = ('order', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('year', 'title', 'tag', 'description')


@admin.register(SiteStatus)
class SiteStatusAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'maintenance_mode', 'estimated_duration', 'updated_at')
    list_editable = ('maintenance_mode', 'estimated_duration')

    def has_add_permission(self, request):
        return not SiteStatus.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SiteSettings)
class SiteSettingsAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'director_name', 'updated_at')

    def has_add_permission(self, request):
        return not SiteSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(BoardMember)
class BoardMemberAdmin(admin.ModelAdmin):
    list_display = (
        'display_name',
        'governance_level',
        'position',
        'country',
        'island',
        'village',
        'user',
        'mandate_period',
        'order',
        'is_active',
    )
    list_editable = ('order', 'is_active')
    list_filter = ('governance_level', 'position', 'country', 'island', 'is_active')
    search_fields = (
        'display_name',
        'custom_title',
        'pole',
        'country',
        'island',
        'village',
        'transversal_college',
        'user__email',
        'user__first_name',
        'user__last_name',
    )
    raw_id_fields = ('user',)


@admin.register(HeroSlide)
class HeroSlideAdmin(admin.ModelAdmin):
    list_display = ('title', 'badge', 'image_url', 'order', 'is_active')
    list_editable = ('order', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('title', 'subtitle', 'badge')


@admin.register(EmailCampaign)
class EmailCampaignAdmin(admin.ModelAdmin):
    list_display = ('subject', 'category', 'audience', 'status', 'sent_count', 'sent_at', 'updated_at')
    list_filter = ('category', 'audience', 'status')
    search_fields = ('subject', 'intro_body', 'custom_emails')
    readonly_fields = ('status', 'sent_at', 'sent_count', 'last_sent_by', 'created_at', 'updated_at')


@admin.register(AutomatedEmailRule)
class AutomatedEmailRuleAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'trigger_type', 'is_enabled', 'fixed_month', 'fixed_day', 'scheduled_date', 'last_sent_count', 'last_sent_at')
    list_editable = ('is_enabled', 'scheduled_date')
    list_filter = ('is_enabled', 'trigger_type', 'audience')
    search_fields = ('name', 'code', 'subject', 'intro_body')
    readonly_fields = ('last_sent_at', 'last_sent_count', 'created_at', 'updated_at')


@admin.register(AutomatedEmailDispatchLog)
class AutomatedEmailDispatchLogAdmin(admin.ModelAdmin):
    list_display = ('rule', 'recipient_email', 'occurrence_key', 'sent_at')
    list_filter = ('rule', 'occurrence_key')
    search_fields = ('recipient_email', 'occurrence_key')
    readonly_fields = ('rule', 'recipient_email', 'occurrence_key', 'sent_at')
