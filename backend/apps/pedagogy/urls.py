from django.urls import path
from .views import (
    FamilyStudentBulkImportView,
    FamilyStudentIntakeView,
    PublicSupportRequestView,
    SubjectListView,
    SubjectDetailView,
    StudentListCreateView,
    StudentDetailView,
    StudentValidateView,
    SupportRequestListCreateView,
    SupportRequestDetailView,
    LearningObjectiveListCreateView,
    LearningObjectiveDetailView,
)

urlpatterns = [
    path('subjects/', SubjectListView.as_view(), name='subject_list'),
    path('subjects/<int:pk>/', SubjectDetailView.as_view(), name='subject_detail'),
    path('students/', StudentListCreateView.as_view(), name='student_list_create'),
    path('students/<int:pk>/', StudentDetailView.as_view(), name='student_detail'),
    path('students/<int:pk>/validate/', StudentValidateView.as_view(), name='student_validate'),
    path('requests/', SupportRequestListCreateView.as_view(), name='support_request_list_create'),
    path('requests/<int:pk>/', SupportRequestDetailView.as_view(), name='support_request_detail'),
    path('public-request/', PublicSupportRequestView.as_view(), name='public_support_request'),
    path('intake/', FamilyStudentIntakeView.as_view(), name='family_student_intake'),
    path('intake/import/', FamilyStudentBulkImportView.as_view(), name='family_student_bulk_import'),
    path('objectives/', LearningObjectiveListCreateView.as_view(), name='learning_objective_list_create'),
    path('objectives/<int:pk>/', LearningObjectiveDetailView.as_view(), name='learning_objective_detail'),
]
