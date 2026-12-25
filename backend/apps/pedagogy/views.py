from django.db.models import Q
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import IsFamilyIntakeOperator
from .intake import (
    is_placeholder_email,
    parse_bool,
    parse_intake_csv,
    process_family_student_intake,
)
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
            return Student.objects.filter(Q(pairings__volunteer=user) | Q(created_by=user)).distinct()
        # Un parent ne voit que ses propres enfants inscrits
        return Student.objects.filter(parent=user)

    def perform_create(self, serializer):
        serializer.save(parent=self.request.user, created_by=self.request.user)

class StudentDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER'] or user.is_staff or user.is_superuser:
            return Student.objects.all()
        if user.role == 'VOLUNTEER':
            return Student.objects.filter(Q(pairings__volunteer=user) | Q(created_by=user)).distinct()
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
        return SupportRequest.objects.filter(Q(requested_by=user) | Q(created_by=user)).distinct()

    def perform_create(self, serializer):
        support_request = serializer.save(
            requested_by=self.request.user,
            created_by=self.request.user,
        )
        send_support_request_confirmation(support_request)

class SupportRequestDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = SupportRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff:
            return SupportRequest.objects.all()
        return SupportRequest.objects.filter(Q(requested_by=user) | Q(created_by=user)).distinct()

def _filter_objectives_queryset(user, base_qs):
    if (
        user.role in ['TECH', 'ADMIN', 'COORDINATOR', 'SAFEGUARDING_OFFICER']
        or user.is_staff
        or user.is_superuser
    ):
        return base_qs
    if user.role == 'VOLUNTEER':
        return base_qs.filter(student__pairings__volunteer=user).distinct()
    if user.role in ['PARENT', 'TEACHER']:
        return base_qs.filter(student__parent=user)
    return LearningObjective.objects.none()


class LearningObjectiveListCreateView(generics.ListCreateAPIView):
    serializer_class = LearningObjectiveSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = LearningObjective.objects.select_related('student', 'subject')
        student_id = self.request.query_params.get('student_id')
        if student_id:
            qs = qs.filter(student_id=student_id)
        return _filter_objectives_queryset(self.request.user, qs)

    def perform_create(self, serializer):
        student = serializer.validated_data.get('student')
        user = self.request.user
        is_staff = (
            user.role in ['TECH', 'ADMIN', 'COORDINATOR']
            or user.is_staff
            or user.is_superuser
        )
        is_parent = student and student.parent_id == user.id
        is_assigned_volunteer = student and student.pairings.filter(volunteer=user).exists()
        if not (is_staff or is_parent or is_assigned_volunteer):
            raise PermissionDenied("Vous n'êtes pas autorisé à définir un objectif pour cet élève.")
        serializer.save()


class LearningObjectiveDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = LearningObjectiveSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = LearningObjective.objects.select_related('student', 'subject')
        return _filter_objectives_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        user = self.request.user
        student = serializer.instance.student
        is_staff = (
            user.role in ['TECH', 'ADMIN', 'COORDINATOR']
            or user.is_staff
            or user.is_superuser
        )
        is_parent = student.parent_id == user.id
        is_assigned_volunteer = student.pairings.filter(volunteer=user).exists()
        if not (is_staff or is_parent or is_assigned_volunteer):
            raise PermissionDenied("Vous n'êtes pas autorisé à modifier cet objectif.")
        serializer.save()


class FamilyStudentIntakeView(APIView):
    """
    Inscription guichet / téléphone d'un dossier Famille + Élève + Demande de soutien
    par un coordinateur, admin ou bénévole habilité (`created_by` tracé).
    """

    permission_classes = [IsFamilyIntakeOperator]

    def post(self, request):
        payload = request.data if isinstance(request.data, dict) else {}
        try:
            result = process_family_student_intake(
                payload,
                operator=request.user,
                default_channel='OFFICE',
                default_send_notifications=False,
            )
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        if result.duplicate:
            return Response(
                {
                    'code': 'DUPLICATE_STUDENT',
                    'detail': (
                        f"Doublon détecté : l'élève {result.student.full_name} "
                        f"({result.student.anonymous_code}) existe déjà pour l'année scolaire "
                        f"{result.student.school_year} avec ce numéro de téléphone."
                    ),
                    'dedup_key': result.student.dedup_key,
                    'existing_student': StudentSerializer(
                        result.student, context={'request': request}
                    ).data,
                },
                status=status.HTTP_409_CONFLICT,
            )

        return Response(
            {
                'student': StudentSerializer(result.student, context={'request': request}).data,
                'support_request': SupportRequestSerializer(
                    result.support_request, context={'request': request}
                ).data,
                'parent_created': result.parent_created,
                'parent_email_placeholder': is_placeholder_email(result.student.parent.email),
                'notifications_sent': result.notifications_sent,
                'created_by': request.user.email,
            },
            status=status.HTTP_201_CREATED,
        )


class FamilyStudentBulkImportView(APIView):
    """
    Import massif (CSV ou JSON) de dossiers Famille & Élève avec dédoublonnage strict
    et sans notifications en rafale (`send_welcome_notifications=False` par défaut).
    """

    permission_classes = [IsFamilyIntakeOperator]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request):
        send_welcome = parse_bool(request.data.get('send_welcome_notifications'), default=False)

        rows = None
        uploaded_file = request.FILES.get('file')
        if uploaded_file is not None:
            if uploaded_file.size > 5 * 1024 * 1024:
                return Response(
                    {'detail': 'Le fichier CSV ne doit pas dépasser 5 Mo.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            rows = parse_intake_csv(uploaded_file.read())
        elif isinstance(request.data, dict) and isinstance(request.data.get('rows'), list):
            rows = request.data['rows']

        if not rows:
            return Response(
                {'detail': 'Aucune ligne exploitable fournie (fichier CSV ou liste rows attendue).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(rows) > 500:
            return Response(
                {'detail': 'Import limité à 500 lignes par lot.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        created = []
        skipped_duplicates = []
        errors = []

        for idx, raw_row in enumerate(rows, start=1):
            if not isinstance(raw_row, dict):
                errors.append({'row': idx, 'detail': 'Format de ligne invalide.'})
                continue

            row_payload = {
                **raw_row,
                'intake_channel': 'IMPORT',
                'send_welcome_notifications': send_welcome,
            }
            try:
                result = process_family_student_intake(
                    row_payload,
                    operator=request.user,
                    default_channel='IMPORT',
                    default_send_notifications=send_welcome,
                )
            except ValueError as exc:
                errors.append({'row': idx, 'detail': str(exc)})
                continue
            except Exception:
                errors.append({'row': idx, 'detail': "Erreur inattendue lors de l'import de cette ligne."})
                continue

            if result.duplicate:
                skipped_duplicates.append(
                    {
                        'row': idx,
                        'anonymous_code': result.student.anonymous_code,
                        'full_name': result.student.full_name,
                        'school_year': result.student.school_year,
                        'dedup_key': result.student.dedup_key,
                    }
                )
            else:
                created.append(
                    {
                        'row': idx,
                        'student_id': result.student.id,
                        'anonymous_code': result.student.anonymous_code,
                        'full_name': result.student.full_name,
                        'school_year': result.student.school_year,
                        'support_request_id': result.support_request.id if result.support_request else None,
                    }
                )

        return Response(
            {
                'total_rows': len(rows),
                'created_count': len(created),
                'skipped_duplicates_count': len(skipped_duplicates),
                'error_count': len(errors),
                'send_welcome_notifications': send_welcome,
                'created': created,
                'skipped_duplicates': skipped_duplicates,
                'errors': errors,
            },
            status=status.HTTP_200_OK,
        )
