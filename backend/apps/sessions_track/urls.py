from django.urls import path
from .views import (
    SessionReportAdminNoteUpdateView,
    SessionReportCreateView,
    SessionReportFeedbackListView,
    TutoringSessionDetailView,
    TutoringSessionListCreateView,
)

urlpatterns = [
    path('', TutoringSessionListCreateView.as_view(), name='session_list_create'),
    path('<int:pk>/', TutoringSessionDetailView.as_view(), name='session_detail'),
    path('reports/', SessionReportCreateView.as_view(), name='session_report_create'),
    path('reports/feedback/', SessionReportFeedbackListView.as_view(), name='session_report_feedback_list'),
    path('reports/<int:pk>/admin-notes/', SessionReportAdminNoteUpdateView.as_view(), name='session_report_admin_notes'),
]
