from rest_framework import generics, permissions
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from apps.core.emails import send_donation_pledge_confirmation
from apps.core.throttling import WriteOnlyScopedRateThrottle
from .models import Donation, Expense, FinancialCampaign
from .serializers import (
    DonationManageSerializer,
    DonationSerializer,
    ExpenseSerializer,
    FinancialCampaignSerializer,
)


def _is_finance_manager(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.role in ['TECH', 'ADMIN', 'FINANCIAL_OFFICER'] or user.is_staff or user.is_superuser)
    )


class IsFinanceOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return _is_finance_manager(request.user)


class DonationListCreateView(generics.ListCreateAPIView):
    pagination_class = None
    throttle_classes = [AnonRateThrottle, UserRateThrottle, WriteOnlyScopedRateThrottle]
    throttle_scope = 'public_submit'

    def get_permissions(self):
        if self.request.method == 'POST':
            # Tout visiteur peut enregistrer une promesse de don ; la gestion reste interne.
            return [permissions.AllowAny()]
        return [IsFinanceOrAdmin()]

    def get_serializer_class(self):
        if _is_finance_manager(self.request.user):
            return DonationManageSerializer
        return DonationSerializer

    def get_queryset(self):
        qs = Donation.objects.all()
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def perform_create(self, serializer):
        if _is_finance_manager(self.request.user):
            donation = serializer.save()
        else:
            # Un visiteur public crée toujours une promesse en attente de validation.
            donation = serializer.save(status=Donation.Status.PLEDGED)
        send_donation_pledge_confirmation(donation)


class DonationDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Donation.objects.all()
    serializer_class = DonationManageSerializer
    permission_classes = [IsFinanceOrAdmin]


class ExpenseListCreateView(generics.ListCreateAPIView):
    serializer_class = ExpenseSerializer
    permission_classes = [IsFinanceOrAdmin]
    pagination_class = None

    def get_queryset(self):
        return Expense.objects.all()

    def perform_create(self, serializer):
        serializer.save(verified_by=self.request.user)


class ExpenseDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Expense.objects.all()
    serializer_class = ExpenseSerializer
    permission_classes = [IsFinanceOrAdmin]


class FinancialCampaignListView(generics.ListCreateAPIView):
    serializer_class = FinancialCampaignSerializer
    permission_classes = [IsFinanceOrAdmin]
    pagination_class = None

    def get_queryset(self):
        return FinancialCampaign.objects.all()


class FinancialCampaignDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = FinancialCampaign.objects.all()
    serializer_class = FinancialCampaignSerializer
    permission_classes = [IsFinanceOrAdmin]
