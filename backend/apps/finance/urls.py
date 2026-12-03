from django.urls import path
from .views import (
    TransparencyOverviewView,
    DonationListCreateView,
    DonationDetailView,
    ExpenseListCreateView,
    ExpenseDetailView,
    FinancialCampaignListView,
    FinancialCampaignDetailView,
)

urlpatterns = [
    path('transparency/', TransparencyOverviewView.as_view(), name='transparency_overview'),
    path('donations/', DonationListCreateView.as_view(), name='donation_list_create'),
    path('donations/<int:pk>/', DonationDetailView.as_view(), name='donation_detail'),
    path('expenses/', ExpenseListCreateView.as_view(), name='expense_list_create'),
    path('expenses/<int:pk>/', ExpenseDetailView.as_view(), name='expense_detail'),
    path('campaigns/', FinancialCampaignListView.as_view(), name='campaign_list'),
    path('campaigns/<int:pk>/', FinancialCampaignDetailView.as_view(), name='campaign_detail'),
]
