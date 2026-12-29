from django.urls import path
from .views import (
    AssignOriginCityView,
    CityListCreateView,
    IslandListView,
    ManagerAccountCreateView,
    MyTerritorialScopeView,
    OfficeDetailView,
    OfficeListCreateView,
    OfficeUserDetailView,
    OfficeUserListCreateView,
    TerritorialDashboardView,
    TerritorialReportDetailView,
    TerritorialReportListCreateView,
    UnassignedOriginsView,
)

urlpatterns = [
    path('islands/', IslandListView.as_view(), name='territory_island_list'),
    path('cities/', CityListCreateView.as_view(), name='territory_city_list_create'),
    path('my-scope/', MyTerritorialScopeView.as_view(), name='territory_my_scope'),
    path('offices/', OfficeListCreateView.as_view(), name='territory_office_list_create'),
    path('offices/<int:pk>/', OfficeDetailView.as_view(), name='territory_office_detail'),
    path('office-users/', OfficeUserListCreateView.as_view(), name='territory_office_user_list_create'),
    path('office-users/<int:pk>/', OfficeUserDetailView.as_view(), name='territory_office_user_detail'),
    path('managers/', ManagerAccountCreateView.as_view(), name='territory_manager_create'),
    path('dashboard/', TerritorialDashboardView.as_view(), name='territory_dashboard'),
    path('unassigned-origins/', UnassignedOriginsView.as_view(), name='territory_unassigned_origins'),
    path('unassigned-origins/assign/', AssignOriginCityView.as_view(), name='territory_assign_origin'),
    path('reports/', TerritorialReportListCreateView.as_view(), name='territory_report_list_create'),
    path('reports/<int:pk>/', TerritorialReportDetailView.as_view(), name='territory_report_detail'),
]
