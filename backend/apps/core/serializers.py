from rest_framework import serializers

from .models import AnnouncementPopup


class AnnouncementPopupSerializer(serializers.ModelSerializer):
    class Meta:
        model = AnnouncementPopup
        fields = [
            'id',
            'title',
            'message',
            'cta_label',
            'cta_url',
            'is_active',
            'start_at',
            'end_at',
            'target_audience',
            'frequency',
            'priority',
            'updated_at',
        ]
        read_only_fields = fields
