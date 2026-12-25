from rest_framework import serializers
from .models import Donation, Expense, FinancialCampaign


class DonationSerializer(serializers.ModelSerializer):
    """Sérialiseur public pour enregistrer une promesse de don sans exposer les champs internes."""

    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Donation
        fields = [
            'id', 'donor_name', 'donor_email', 'is_anonymous', 'amount', 'currency',
            'amount_eur', 'status', 'status_display', 'allocation', 'payment_method',
            'received_at',
        ]
        read_only_fields = ['id', 'amount_eur', 'status', 'status_display']
        extra_kwargs = {
            'donor_email': {'write_only': True, 'required': False, 'allow_blank': True},
        }


class DonationManageSerializer(serializers.ModelSerializer):
    """Sérialiseur interne complet réservé aux admins et responsables financiers."""

    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Donation
        fields = [
            'id', 'donor_name', 'donor_email', 'is_anonymous', 'amount', 'currency',
            'amount_eur', 'status', 'status_display', 'allocation', 'payment_method',
            'received_at', 'notes',
        ]
        read_only_fields = ['id', 'amount_eur', 'status_display']


class ExpenseSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)

    class Meta:
        model = Expense
        fields = [
            'id', 'title', 'category', 'category_display', 'amount',
            'currency', 'amount_eur', 'spent_at', 'receipt_reference',
            'is_publicly_auditable',
        ]


class FinancialCampaignSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialCampaign
        fields = '__all__'
