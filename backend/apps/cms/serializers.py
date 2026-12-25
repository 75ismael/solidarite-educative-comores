from rest_framework import serializers
from apps.core.validators import validate_safe_raster_image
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
)

class PageContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PageContent
        fields = '__all__'

class ArticleSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)

    class Meta:
        model = Article
        fields = '__all__'

class KeyMetricSerializer(serializers.ModelSerializer):
    class Meta:
        model = KeyMetric
        fields = '__all__'

class TestimonialSerializer(serializers.ModelSerializer):
    role_type_display = serializers.CharField(source='get_role_type_display', read_only=True)
    mission_title = serializers.CharField(source='mission.title', read_only=True)
    photo_display = serializers.SerializerMethodField()

    class Meta:
        model = Testimonial
        fields = '__all__'

    def get_photo_display(self, obj):
        request = self.context.get('request')
        if obj.photo:
            try:
                if request:
                    return request.build_absolute_uri(obj.photo.url)
                return obj.photo.url
            except Exception:
                pass
        return obj.avatar_url or ''

    def validate_photo(self, value):
        return validate_safe_raster_image(value, max_size_mb=5, field_label='La photo')

class FAQItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQItem
        fields = '__all__'

class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = '__all__'
        read_only_fields = ['id', 'is_addressed', 'created_at']


class ContactMessageAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

class PartnerSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    logo_display = serializers.SerializerMethodField()
    remove_logo = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = Partner
        fields = '__all__'

    def get_logo_display(self, obj):
        request = self.context.get('request')
        if obj.logo:
            try:
                if request:
                    return request.build_absolute_uri(obj.logo.url)
                return obj.logo.url
            except Exception:
                pass
        return (obj.logo_url or '').strip()

    def validate_logo(self, value):
        return validate_safe_raster_image(value, max_size_mb=5, field_label='Le logo')

    def create(self, validated_data):
        validated_data.pop('remove_logo', False)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        remove_logo = validated_data.pop('remove_logo', False)
        new_logo = validated_data.get('logo')

        if remove_logo:
            if instance.logo:
                instance.logo.delete(save=False)
            instance.logo = None
            validated_data['logo_url'] = ''
        elif new_logo and instance.logo and instance.logo.name != new_logo.name:
            instance.logo.delete(save=False)

        return super().update(instance, validated_data)

class MilestoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Milestone
        fields = '__all__'


class SiteStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteStatus
        fields = [
            'maintenance_mode',
            'maintenance_message',
            'estimated_duration',
            'email_confirmation_expiry_hours',
            'otp_expiry_minutes',
            'updated_at',
        ]
        read_only_fields = ['updated_at']


class SiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSettings
        fields = '__all__'
        read_only_fields = ['id', 'updated_at']


class BoardMemberSerializer(serializers.ModelSerializer):
    governance_level_display = serializers.CharField(source='get_governance_level_display', read_only=True)
    position_display = serializers.CharField(source='get_position_display', read_only=True)
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)
    effective_name = serializers.SerializerMethodField()
    effective_title = serializers.SerializerMethodField()
    effective_photo_url = serializers.SerializerMethodField()

    class Meta:
        model = BoardMember
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def get_effective_name(self, obj):
        if obj.display_name:
            return obj.display_name
        if obj.user:
            return obj.user.get_full_name() or obj.user.username
        return ''

    def get_effective_title(self, obj):
        return obj.custom_title or obj.get_position_display()

    def get_effective_photo_url(self, obj):
        if (obj.photo_url or '').strip():
            return obj.photo_url.strip()
        if obj.user:
            return obj.user.effective_avatar
        from apps.accounts.avatars import resolve_default_avatar
        return resolve_default_avatar('UNSPECIFIED', obj.display_name or '')

    def validate(self, attrs):
        user = attrs.get('user', getattr(self.instance, 'user', None))
        display_name = attrs.get('display_name', getattr(self.instance, 'display_name', ''))
        if not user and not (display_name or '').strip():
            raise serializers.ValidationError(
                'Veuillez sélectionner un membre inscrit ou renseigner un nom complet.'
            )
        return attrs


class HeroSlideSerializer(serializers.ModelSerializer):
    class Meta:
        model = HeroSlide
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


class EmailCampaignSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    audience_display = serializers.CharField(source='get_audience_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    last_sent_by_email = serializers.EmailField(source='last_sent_by.email', read_only=True)
    estimated_recipients_count = serializers.SerializerMethodField()

    class Meta:
        model = EmailCampaign
        fields = '__all__'
        read_only_fields = ['id', 'status', 'sent_at', 'sent_count', 'last_sent_by', 'created_at', 'updated_at']

    def get_estimated_recipients_count(self, obj):
        return len(EmailCampaign.resolve_recipients(obj.audience, obj.custom_emails))


class AutomatedEmailRuleSerializer(serializers.ModelSerializer):
    trigger_type_display = serializers.CharField(source='get_trigger_type_display', read_only=True)
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    audience_display = serializers.CharField(source='get_audience_display', read_only=True)

    class Meta:
        model = AutomatedEmailRule
        fields = '__all__'
        read_only_fields = ['id', 'last_sent_at', 'last_sent_count', 'created_at', 'updated_at']

    def validate(self, attrs):
        trigger_type = attrs.get('trigger_type', getattr(self.instance, 'trigger_type', AutomatedEmailRule.TriggerType.CUSTOM_DATE))
        fixed_month = attrs.get('fixed_month', getattr(self.instance, 'fixed_month', None))
        fixed_day = attrs.get('fixed_day', getattr(self.instance, 'fixed_day', None))
        if trigger_type == AutomatedEmailRule.TriggerType.FIXED_DATE:
            if fixed_month is not None and not (1 <= int(fixed_month) <= 12):
                raise serializers.ValidationError({'fixed_month': 'Le mois doit être compris entre 1 et 12.'})
            if fixed_day is not None and not (1 <= int(fixed_day) <= 31):
                raise serializers.ValidationError({'fixed_day': 'Le jour doit être compris entre 1 et 31.'})
        return attrs

