from django.db.models import Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.permissions import IsFamilyIntakeOperator
from apps.admin_dashboard.services import record_admin_audit
from apps.territories.permissions import IsTerritorialValidator
from apps.territories.scoping import (
    can_manage_city,
    get_user_territorial_scope,
    scope_students_queryset,
    scope_support_requests_queryset,
    validate_territorial_query_params,
)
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
        qs = Student.objects.select_related('origin_city__island', 'current_city__island', 'parent')
        qs = scope_students_queryset(self.request.user, qs)
        qs = validate_territorial_query_params(self.request, qs, unassigned_prefix='')
        reg_status = self.request.query_params.get('registration_status')
        if reg_status:
            qs = qs.filter(registration_status=reg_status)
        return qs

    def perform_create(self, serializer):
        origin_city = serializer.validated_data.get('origin_city')
        user = self.request.user
        scope = get_user_territorial_scope(user)
        if scope.is_manager and not scope.is_national and origin_city is not None:
            if not can_manage_city(user, origin_city.id):
                raise PermissionDenied("Vous ne pouvez pas créer un élève hors de votre ressort territorial.")
        serializer.save(parent=user, created_by=user)


class StudentDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Student.objects.select_related('origin_city__island', 'current_city__island', 'parent')
        return scope_students_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        user = self.request.user
        instance = serializer.instance
        scope = get_user_territorial_scope(user)
        if 'origin_city' in serializer.validated_data:
            new_origin = serializer.validated_data.get('origin_city')
            if instance.origin_verified and new_origin != instance.origin_city and not scope.is_national:
                raise PermissionDenied("La ville d'origine vérifiée ne peut être modifiée que par l'administration nationale.")
            if scope.is_manager and not scope.is_national and new_origin is not None:
                if not can_manage_city(user, new_origin.id):
                    raise PermissionDenied("Vous ne pouvez pas rattacher un élève à une autre ville.")
        serializer.save()


class StudentValidateView(APIView):
    """Permet à un responsable territorial habilité de valider un dossier élève et vérifier sa ville d'origine."""

    permission_classes = [IsTerritorialValidator]

    def post(self, request, pk):
        student = scope_students_queryset(
            request.user,
            Student.objects.select_related('origin_city__island'),
        ).filter(pk=pk).first()
        if not student:
            return Response({'detail': 'Dossier élève introuvable dans votre périmètre.'}, status=status.HTTP_404_NOT_FOUND)

        decision = (request.data.get('decision') or 'VALIDATED').strip().upper()
        if decision not in (Student.RegistrationStatus.VALIDATED, Student.RegistrationStatus.REJECTED):
            return Response({'detail': 'Décision invalide (VALIDATED ou REJECTED).'}, status=status.HTTP_400_BAD_REQUEST)

        origin_city_id = request.data.get('origin_city')
        if origin_city_id:
            from apps.territories.models import City
            target_city = City.objects.filter(pk=origin_city_id, is_active=True).first()
            if not target_city:
                return Response({'detail': "Ville d'origine introuvable."}, status=status.HTTP_404_NOT_FOUND)
            scope = get_user_territorial_scope(request.user)
            if not scope.is_national and not can_manage_city(request.user, target_city.id):
                raise PermissionDenied("Vous ne pouvez pas rattacher un élève à une autre ville.")
            student.origin_city = target_city

        if decision == Student.RegistrationStatus.VALIDATED and not student.origin_city_id:
            return Response(
                {'detail': "La ville d'origine doit être renseignée avant validation."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        student.registration_status = decision
        student.validated_by = request.user
        student.validated_at = now
        if decision == Student.RegistrationStatus.VALIDATED:
            student.origin_verified = True
            student.origin_verified_by = request.user
            student.origin_verified_at = now
            student.requests.filter(status=SupportRequest.Status.PENDING).update(
                status=SupportRequest.Status.VALIDATED
            )
        student.save()

        record_admin_audit(
            request,
            action=f'pedagogy.student.{decision.lower()}',
            target=student.anonymous_code,
            status='OK',
            details=f'origin_city={student.origin_city.name if student.origin_city else ""}',
        )
        return Response(StudentSerializer(student, context={'request': request}).data)


class SupportRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = SupportRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = SupportRequest.objects.select_related(
            'student__origin_city__island',
            'student__current_city__island',
            'requested_by',
            'created_by',
        ).prefetch_related('subjects')
        qs = scope_support_requests_queryset(self.request.user, qs)
        qs = validate_territorial_query_params(
            self.request,
            qs,
            island_field='student__origin_city__island_id',
            city_field='student__origin_city_id',
            unassigned_prefix='student__',
        )
        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def perform_create(self, serializer):
        student = serializer.validated_data.get('student')
        user = self.request.user
        if student is not None:
            in_scope = scope_students_queryset(user, Student.objects.filter(pk=student.pk)).exists()
            if not in_scope:
                raise PermissionDenied("Vous n'êtes pas autorisé à créer une demande pour cet élève.")
        support_request = serializer.save(
            requested_by=user,
            created_by=user,
        )
        send_support_request_confirmation(support_request)


class SupportRequestDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = SupportRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = SupportRequest.objects.select_related(
            'student__origin_city__island',
            'student__current_city__island',
        ).prefetch_related('subjects')
        return scope_support_requests_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        user = self.request.user
        scope = get_user_territorial_scope(user)
        if 'student' in serializer.validated_data:
            new_student = serializer.validated_data.get('student')
            if new_student != serializer.instance.student:
                if not scope_students_queryset(user, Student.objects.filter(pk=new_student.pk)).exists():
                    raise PermissionDenied("Vous ne pouvez pas réaffecter cette demande à un élève hors ressort.")
        if 'status' in serializer.validated_data:
            if not scope.is_manager:
                raise PermissionDenied("Seule la coordination territoriale peut modifier le statut d'une demande.")
            new_status = serializer.validated_data.get('status')
            if new_status == SupportRequest.Status.VALIDATED and not scope.can_validate_registrations:
                raise PermissionDenied("Vous n'êtes pas autorisé à valider les inscriptions.")
        serializer.save()


def _filter_objectives_queryset(user, base_qs):
    if getattr(user, 'role', '') == 'SAFEGUARDING_OFFICER':
        return base_qs
    scope = get_user_territorial_scope(user)
    if scope.is_national:
        return base_qs
    if scope.level in ('ISLAND', 'MUNICIPAL'):
        allowed_students = scope_students_queryset(user, Student.objects.all())
        return base_qs.filter(student__in=allowed_students).distinct()
    if user.role == 'VOLUNTEER':
        return base_qs.filter(student__pairings__volunteer=user).distinct()
    if user.role == 'STUDENT':
        return base_qs.filter(Q(student__student_user=user) | Q(student__parent=user)).distinct()
    if user.role in ['PARENT', 'TEACHER']:
        return base_qs.filter(student__parent=user)
    return LearningObjective.objects.none()


class LearningObjectiveListCreateView(generics.ListCreateAPIView):
    serializer_class = LearningObjectiveSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = LearningObjective.objects.select_related('student__origin_city__island', 'subject')
        student_id = self.request.query_params.get('student_id')
        if student_id:
            qs = qs.filter(student_id=student_id)
        qs = _filter_objectives_queryset(self.request.user, qs)
        return validate_territorial_query_params(
            self.request,
            qs,
            island_field='student__origin_city__island_id',
            city_field='student__origin_city_id',
        )

    def perform_create(self, serializer):
        student = serializer.validated_data.get('student')
        user = self.request.user
        scope = get_user_territorial_scope(user)
        is_scoped_mgr = (
            scope.is_national
            or (
                scope.is_manager
                and student is not None
                and scope_students_queryset(user, Student.objects.filter(pk=student.pk)).exists()
            )
        )
        is_parent = student and (student.parent_id == user.id or student.student_user_id == user.id)
        is_assigned_volunteer = student and student.pairings.filter(volunteer=user).exists()
        if not (is_scoped_mgr or is_parent or is_assigned_volunteer):
            raise PermissionDenied("Vous n'êtes pas autorisé à définir un objectif pour cet élève.")
        serializer.save()


class LearningObjectiveDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = LearningObjectiveSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = LearningObjective.objects.select_related('student__origin_city__island', 'subject')
        return _filter_objectives_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        user = self.request.user
        student = serializer.instance.student
        scope = get_user_territorial_scope(user)
        is_scoped_mgr = (
            scope.is_national
            or (
                scope.is_manager
                and scope_students_queryset(user, Student.objects.filter(pk=student.pk)).exists()
            )
        )
        is_parent = student.parent_id == user.id or student.student_user_id == user.id
        is_assigned_volunteer = student.pairings.filter(volunteer=user).exists()
        if not (is_scoped_mgr or is_parent or is_assigned_volunteer):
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
            msg = str(exc)
            if 'ressort territorial' in msg.lower():
                raise PermissionDenied(msg)
            return Response({'detail': msg}, status=status.HTTP_400_BAD_REQUEST)

        if result.duplicate:
            dup_in_scope = scope_students_queryset(
                request.user, Student.objects.filter(pk=result.student.pk)
            ).exists()
            if not dup_in_scope:
                return Response(
                    {
                        'code': 'DUPLICATE_STUDENT',
                        'detail': "Doublon détecté : un dossier identique existe déjà pour cette année scolaire.",
                    },
                    status=status.HTTP_409_CONFLICT,
                )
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
                dup_in_scope = scope_students_queryset(
                    request.user, Student.objects.filter(pk=result.student.pk)
                ).exists()
                if dup_in_scope:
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
                    skipped_duplicates.append(
                        {
                            'row': idx,
                            'detail': 'Doublon détecté hors ressort territorial (dossier protégé).',
                            'school_year': result.student.school_year,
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
