from rest_framework import generics, permissions, status
from rest_framework.response import Response
from .models import Subject, Student, SupportRequest, LearningObjective
from .serializers import (
    SubjectSerializer,
    StudentSerializer,
    SupportRequestSerializer,
    LearningObjectiveSerializer,
)
from apps.core.emails import send_support_request_confirmation

class IsPedagogyManagerOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
        )


class SubjectListView(generics.ListCreateAPIView):
    serializer_class = SubjectSerializer
    permission_classes = [IsPedagogyManagerOrReadOnly]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        include_inactive = self.request.query_params.get('include_inactive') in ('1', 'true')
        is_mgr = bool(
            user
            and user.is_authenticated
            and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
        )
        if is_mgr and include_inactive:
            return Subject.objects.all()
        return Subject.objects.filter(is_active=True)


class SubjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Subject.objects.all()
    serializer_class = SubjectSerializer
    permission_classes = [IsPedagogyManagerOrReadOnly]

class StudentListCreateView(generics.ListCreateAPIView):
    serializer_class = StudentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER'] or user.is_staff or user.is_superuser:
            return Student.objects.all()
        if user.role == 'VOLUNTEER':
            return Student.objects.filter(pairings__volunteer=user).distinct()
        # Un parent ne voit que ses propres enfants inscrits
        return Student.objects.filter(parent=user)

    def perform_create(self, serializer):
        serializer.save(parent=self.request.user)

class StudentDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER'] or user.is_staff or user.is_superuser:
            return Student.objects.all()
        if user.role == 'VOLUNTEER':
            return Student.objects.filter(pairings__volunteer=user).distinct()
        return Student.objects.filter(parent=user)

class SupportRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = SupportRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff:
            status_param = self.request.query_params.get('status')
            if status_param:
                return SupportRequest.objects.filter(status=status_param)
            return SupportRequest.objects.all()
        return SupportRequest.objects.filter(requested_by=user)

    def perform_create(self, serializer):
        support_request = serializer.save(requested_by=self.request.user)
        send_support_request_confirmation(support_request)

class SupportRequestDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = SupportRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff:
            return SupportRequest.objects.all()
        return SupportRequest.objects.filter(requested_by=user)

class LearningObjectiveListCreateView(generics.ListCreateAPIView):
    serializer_class = LearningObjectiveSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        student_id = self.request.query_params.get('student_id')
        if student_id:
            return LearningObjective.objects.filter(student_id=student_id)
        return LearningObjective.objects.all()

class LearningObjectiveDetailView(generics.RetrieveUpdateAPIView):
    queryset = LearningObjective.objects.all()
    serializer_class = LearningObjectiveSerializer
    permission_classes = [permissions.IsAuthenticated]
