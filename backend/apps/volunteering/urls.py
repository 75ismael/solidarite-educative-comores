from django.urls import path
from .views import (
    VolunteerProfileMeView,
    VolunteerProfileListView,
    VolunteerProfileDetailView,
    VolunteerValidateOriginView,
    VolunteerInstitutionalStatementView,
    PublicMissionListView,
    PublicMissionDetailView,
    MissionApplicationListCreateView,
    MissionApplicationDetailView,
    VolunteerCertificatePDFView,
)

urlpatterns = [
    path('profile/me/', VolunteerProfileMeView.as_view(), name='volunteer_profile_me'),
    path('profiles/', VolunteerProfileListView.as_view(), name='volunteer_profiles_list'),
    path('profiles/<int:pk>/', VolunteerProfileDetailView.as_view(), name='volunteer_profile_detail'),
    path('profiles/<int:pk>/validate-origin/', VolunteerValidateOriginView.as_view(), name='volunteer_validate_origin'),
    path('profiles/<int:pk>/institutional-statement/', VolunteerInstitutionalStatementView.as_view(), name='volunteer_institutional_statement'),
    path('missions/', PublicMissionListView.as_view(), name='public_missions_list'),
    path('missions/<int:pk>/', PublicMissionDetailView.as_view(), name='public_missions_detail'),
    path('applications/', MissionApplicationListCreateView.as_view(), name='mission_applications'),
    path('applications/<int:pk>/', MissionApplicationDetailView.as_view(), name='mission_application_detail'),
    path('certificate/pdf/', VolunteerCertificatePDFView.as_view(), name='volunteer_certificate_pdf'),
]
