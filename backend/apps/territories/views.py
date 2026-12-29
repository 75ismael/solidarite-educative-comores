from __future__ import annotations

import secrets
import uuid
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.serializers import AdminUserSerializer
from apps.admin_dashboard.services import record_admin_audit
from apps.matching.models import Pairing
from apps.pedagogy.models import Student, SupportRequest
from apps.sessions_track.models import TutoringSession
from apps.volunteering.models import VolunteerProfile
from .models import City, Island, Office, OfficeUser, TerritorialReport
from .permissions import IsNationalAdmin, IsTerritorialManager
from .scoping import (
    can_manage_city,
    can_manage_island,
    get_user_territorial_scope,
    parse_positive_int_param,
    scope_offices_queryset,
    scope_pairings_queryset,
    scope_reports_queryset,
    scope_sessions_queryset,
    scope_students_queryset,
    scope_volunteer_profiles_queryset,
    validate_territorial_query_params,
)
from .serializers import (
    CitySerializer,
    IslandSerializer,
    OfficeSerializer,
    OfficeUserSerializer,
    TerritorialReportSerializer,
)

User = get_user_model()


def _annotate_office_metrics(office_obj: Office) -> Office:
    """Calcule les effectifs territoriaux réels du bureau sans dupliquer de données."""
    if office_obj.office_type == Office.OfficeType.ISLAND and office_obj.island_id:
        stu_q = Q(origin_city__island_id=office_obj.island_id, origin_verified=True)
        men_q = Q(origin_city__island_id=office_obj.island_id, origin_verified=True)
        pair_q = Q(student__origin_city__island_id=office_obj.island_id, student__origin_verified=True, status=Pairing.Status.ACTIVE)
    elif office_obj.office_type == Office.OfficeType.MUNICIPAL and office_obj.city_id:
        stu_q = Q(origin_city_id=office_obj.city_id, origin_verified=True)
        men_q = Q(origin_city_id=office_obj.city_id, origin_verified=True)
        pair_q = Q(student__origin_city_id=office_obj.city_id, student__origin_verified=True, status=Pairing.Status.ACTIVE)
    else:
        office_obj.scoped_students_count = 0
        office_obj.scoped_mentors_count = 0
        office_obj.scoped_active_pairings_count = 0
        return office_obj

    office_obj.scoped_students_count = Student.objects.filter(stu_q).count()
    office_obj.scoped_mentors_count = VolunteerProfile.objects.filter(men_q).count()
    office_obj.scoped_active_pairings_count = Pairing.objects.filter(pair_q).count()
    return office_obj


class IslandListView(generics.ListAPIView):
    """Liste des 3 îles des Comores."""

    serializer_class = IslandSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        return Island.objects.filter(is_active=True).order_by('id')


class CityListCreateView(generics.ListCreateAPIView):
    """Liste publique des villes ; création réservée à l'admin national ou au responsable insulaire habilité."""

    serializer_class = CitySerializer
    pagination_class = None

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [IsTerritorialManager()]

    def get_queryset(self):
        qs = City.objects.select_related('island', 'municipal_office').filter(is_active=True)
        island_id = self.request.query_params.get('island')
        island_code = (self.request.query_params.get('island_code') or '').strip().upper()
        if island_id and str(island_id).isdigit():
            qs = qs.filter(island_id=int(island_id))
        if island_code:
            qs = qs.filter(island__code=island_code)
        return qs.order_by('island__id', 'name')

    def perform_create(self, serializer):
        scope = get_user_territorial_scope(self.request.user)
        island = serializer.validated_data.get('island')
        if not scope.is_national:
            if not (scope.level == 'ISLAND' and scope.can_manage_municipal_offices and island and island.id in scope.island_ids):
                raise PermissionDenied("Vous n'êtes pas autorisé à créer une ville sur cette île.")
        try:
            city = serializer.save()
        except IntegrityError:
            raise ValidationError({'name': 'Cette ville existe déjà sur cette île.'})
        record_admin_audit(
            self.request,
            action='territories.city.create',
            target=f'{city.name} ({city.island.code})',
            status='OK',
        )


class MyTerritorialScopeView(APIView):
    """Retourne le périmètre territorial et les autorisations de l'utilisateur connecté."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        scope = get_user_territorial_scope(request.user)
        payload = scope.to_dict()
        payload['assignments'] = OfficeUserSerializer(scope.assignments, many=True).data
        return Response(payload)


class OfficeListCreateView(generics.ListCreateAPIView):
    """Consultation et création des bureaux insulaires et municipaux."""

    serializer_class = OfficeSerializer
    permission_classes = [IsTerritorialManager]
    pagination_class = None

    def get_queryset(self):
        qs = Office.objects.select_related('island', 'city__island').annotate(
            active_managers_count=Count('office_users', filter=Q(office_users__is_active=True))
        )
        qs = scope_offices_queryset(self.request.user, qs)
        validate_territorial_query_params(self.request, qs, island_field=None, city_field=None)
        office_type = (self.request.query_params.get('office_type') or '').strip().upper()
        island_param = self.request.query_params.get('island') or self.request.query_params.get('island_id')
        isl = parse_positive_int_param(island_param, 'island')
        if office_type in (Office.OfficeType.ISLAND, Office.OfficeType.MUNICIPAL):
            qs = qs.filter(office_type=office_type)
        if isl is not None:
            scope = get_user_territorial_scope(self.request.user)
            if not scope.is_national:
                if scope.level != 'ISLAND' or isl not in scope.island_ids:
                    raise PermissionDenied("Vous n'êtes pas autorisé à consulter les bureaux d'une autre île.")
            qs = qs.filter(Q(island_id=isl) | Q(city__island_id=isl))
        city_id = parse_positive_int_param(self.request.query_params.get('city_id'), 'city_id')
        if city_id is not None:
            qs = qs.filter(city_id=city_id)
        return qs.order_by('office_type', 'name')

    def list(self, request, *args, **kwargs):
        queryset = [_annotate_office_metrics(o) for o in self.get_queryset()]
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)

    def perform_create(self, serializer):
        user = self.request.user
        scope = get_user_territorial_scope(user)
        office_type = serializer.validated_data.get('office_type')
        city = serializer.validated_data.get('city')

        is_nat_admin = getattr(user, 'role', '') in ('ADMIN', 'TECH') or user.is_superuser
        if not is_nat_admin:
            if not (
                scope.level == 'ISLAND'
                and scope.can_manage_municipal_offices
                and office_type == Office.OfficeType.MUNICIPAL
                and city is not None
                and city.island_id in scope.island_ids
            ):
                raise PermissionDenied(
                    "Vous ne pouvez créer que des bureaux municipaux sur votre propre île selon vos autorisations."
                )

        office = serializer.save(created_by=user)
        _annotate_office_metrics(office)
        record_admin_audit(
            self.request,
            action='territories.office.create',
            target=f'{office.code} ({office.name})',
            status='OK',
        )


class OfficeDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Détail, modification et désactivation d'un bureau territorial."""

    serializer_class = OfficeSerializer
    permission_classes = [IsTerritorialManager]

    def get_queryset(self):
        qs = Office.objects.select_related('island', 'city__island').annotate(
            active_managers_count=Count('office_users', filter=Q(office_users__is_active=True))
        )
        return scope_offices_queryset(self.request.user, qs)

    def retrieve(self, request, *args, **kwargs):
        instance = _annotate_office_metrics(self.get_object())
        return Response(self.get_serializer(instance).data)

    def perform_update(self, serializer):
        user = self.request.user
        scope = get_user_territorial_scope(user)
        office = self.get_object()
        is_nat_admin = getattr(user, 'role', '') in ('ADMIN', 'TECH') or user.is_superuser
        if not is_nat_admin:
            can_edit_municipal = (
                scope.level == 'ISLAND'
                and scope.can_manage_municipal_offices
                and office.office_type == Office.OfficeType.MUNICIPAL
                and office.city_id is not None
                and office.city.island_id in scope.island_ids
            )
            if not can_edit_municipal:
                raise PermissionDenied("Vous n'êtes pas autorisé à modifier ce bureau.")
        updated = serializer.save()
        _annotate_office_metrics(updated)
        record_admin_audit(
            self.request,
            action='territories.office.update',
            target=f'{updated.code}',
            status='OK',
            details=f'is_active={updated.is_active}',
        )

    def destroy(self, request, *args, **kwargs):
        user = request.user
        if not (getattr(user, 'role', '') in ('ADMIN', 'TECH') or user.is_superuser):
            raise PermissionDenied("Seul l'administrateur national peut supprimer un bureau.")
        office = self.get_object()
        code = office.code
        office.is_active = False
        office.save(update_fields=['is_active', 'updated_at'])
        record_admin_audit(
            request,
            action='territories.office.deactivate',
            target=code,
            status='OK',
        )
        return Response(
            {'detail': f'Le bureau {code} a été désactivé.', 'id': office.id, 'is_active': False},
            status=status.HTTP_200_OK,
        )


class OfficeUserListCreateView(generics.ListCreateAPIView):
    """Liste et affecte les responsables aux bureaux avec gestion granulaire des autorisations."""

    serializer_class = OfficeUserSerializer
    permission_classes = [IsTerritorialManager]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        scope = get_user_territorial_scope(user)
        qs = OfficeUser.objects.select_related('user', 'office__island', 'office__city__island')
        is_nat_admin = getattr(user, 'role', '') in ('ADMIN', 'TECH') or user.is_superuser
        if not is_nat_admin:
            if scope.level == 'ISLAND':
                qs = qs.filter(
                    Q(office_id__in=scope.office_ids)
                    | Q(office__office_type=Office.OfficeType.MUNICIPAL, office__city__island_id__in=scope.island_ids)
                )
            elif scope.level == 'MUNICIPAL':
                qs = qs.filter(office_id__in=scope.office_ids)
            else:
                return qs.none()

        office_id = self.request.query_params.get('office')
        if office_id and str(office_id).isdigit():
            qs = qs.filter(office_id=int(office_id))
        return qs.order_by('office__office_type', 'office__name', '-assigned_at')

    def perform_create(self, serializer):
        actor = self.request.user
        scope = get_user_territorial_scope(actor)
        office = serializer.validated_data.get('office')
        target_user = serializer.validated_data.get('user')

        is_nat_admin = getattr(actor, 'role', '') in ('ADMIN', 'TECH') or actor.is_superuser
        if target_user.id == actor.id and not is_nat_admin:
            raise PermissionDenied("Vous ne pouvez pas modifier votre propre affectation à un bureau.")

        if not is_nat_admin:
            can_manage_target_office = (
                scope.level == 'ISLAND'
                and scope.can_manage_staff
                and scope.can_manage_municipal_offices
                and office.office_type == Office.OfficeType.MUNICIPAL
                and office.city_id is not None
                and office.city.island_id in scope.island_ids
            )
            if not can_manage_target_office:
                raise PermissionDenied("Vous n'êtes pas autorisé à affecter des responsables à ce bureau.")
            if target_user.is_superuser or target_user.role in ('ADMIN', 'TECH', 'ISLAND_MANAGER'):
                raise PermissionDenied("Vous ne pouvez pas réaffecter un administrateur ou responsable insulaire.")

        extra = {'assigned_by': actor}
        if not is_nat_admin:
            extra['can_manage_municipal_offices'] = False
            extra['can_manage_staff'] = False
            if not scope.can_authorize_cross_territory:
                extra['can_authorize_cross_territory'] = False

        try:
            assignment = serializer.save(**extra)
        except IntegrityError:
            raise ValidationError({'detail': 'Cet utilisateur est déjà affecté à ce bureau.'})

        # Synchroniser le rôle applicatif si l'utilisateur n'est pas déjà admin/tech/superuser
        if target_user.role not in ('ADMIN', 'TECH') and not target_user.is_superuser:
            desired_role = (
                User.Role.ISLAND_MANAGER
                if office.office_type == Office.OfficeType.ISLAND
                else User.Role.CITY_MANAGER
            )
            if target_user.role != desired_role:
                target_user.role = desired_role
                target_user.is_verified = True
                target_user.save(update_fields=['role', 'is_verified'])

        record_admin_audit(
            self.request,
            action='territories.office_user.assign',
            target=f'{target_user.email} -> {office.code}',
            status='OK',
        )


class OfficeUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Mise à jour des autorisations ou retrait d'un responsable de bureau."""

    serializer_class = OfficeUserSerializer
    permission_classes = [IsTerritorialManager]

    def get_queryset(self):
        return OfficeUserListCreateView(request=self.request).get_queryset()

    def perform_update(self, serializer):
        actor = self.request.user
        scope = get_user_territorial_scope(actor)
        assignment = self.get_object()
        is_nat_admin = getattr(actor, 'role', '') in ('ADMIN', 'TECH') or actor.is_superuser

        # Interdire à un utilisateur de modifier ses propres autorisations ou son bureau
        if assignment.user_id == actor.id and not actor.is_superuser:
            raise PermissionDenied("Vous ne pouvez pas modifier vos propres autorisations ou votre bureau.")

        # Empêcher la réaffectation vers un autre utilisateur ou bureau via PATCH partiel
        if 'user' in serializer.validated_data and serializer.validated_data['user'] != assignment.user:
            raise PermissionDenied("Le compte utilisateur d'une affectation ne peut pas être remplacé par modification.")
        if 'office' in serializer.validated_data and serializer.validated_data['office'] != assignment.office and not is_nat_admin:
            raise PermissionDenied("Seul l'administrateur national peut transférer une affectation vers un autre bureau.")

        if not is_nat_admin:
            can_edit = (
                scope.level == 'ISLAND'
                and scope.can_manage_staff
                and scope.can_manage_municipal_offices
                and assignment.office.office_type == Office.OfficeType.MUNICIPAL
                and assignment.office.city_id is not None
                and assignment.office.city.island_id in scope.island_ids
            )
            if not can_edit:
                raise PermissionDenied("Vous n'êtes pas autorisé à modifier ce responsable.")
            if serializer.validated_data.get('can_manage_municipal_offices'):
                raise PermissionDenied("Un responsable municipal ne peut pas recevoir la gestion des bureaux municipaux.")
            if serializer.validated_data.get('can_manage_staff'):
                raise PermissionDenied("Seul l'administrateur national peut accorder la gestion du personnel.")
            if serializer.validated_data.get('can_authorize_cross_territory') and not scope.can_authorize_cross_territory:
                raise PermissionDenied("Vous ne pouvez pas déléguer une autorisation inter-territoriale que vous ne détenez pas.")

        updated = serializer.save()
        record_admin_audit(
            self.request,
            action='territories.office_user.update',
            target=f'{updated.user.email} @ {updated.office.code}',
            status='OK',
            details=f'active={updated.is_active}, validate={updated.can_validate_registrations}, cross={updated.can_authorize_cross_territory}',
        )

    def perform_destroy(self, instance):
        actor = self.request.user
        is_nat_admin = getattr(actor, 'role', '') in ('ADMIN', 'TECH') or actor.is_superuser
        if instance.user_id == actor.id and not actor.is_superuser:
            raise PermissionDenied("Vous ne pouvez pas supprimer votre propre rattachement.")
        if not is_nat_admin:
            scope = get_user_territorial_scope(actor)
            if not (
                scope.level == 'ISLAND'
                and scope.can_manage_staff
                and scope.can_manage_municipal_offices
                and instance.office.office_type == Office.OfficeType.MUNICIPAL
                and instance.office.city_id is not None
                and instance.office.city.island_id in scope.island_ids
            ):
                raise PermissionDenied("Action non autorisée sur ce responsable.")
        target_label = f'{instance.user.email} @ {instance.office.code}'
        instance.delete()
        record_admin_audit(
            self.request,
            action='territories.office_user.remove',
            target=target_label,
            status='OK',
        )


class ManagerAccountCreateView(APIView):
    """Permet à l'administrateur national de créer un compte responsable et l'affecter directement à un bureau."""

    permission_classes = [IsNationalAdmin]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        email = str(data.get('email') or '').strip().lower()
        first_name = str(data.get('first_name') or '').strip()
        last_name = str(data.get('last_name') or '').strip()
        password = str(data.get('password') or '').strip() or secrets.token_urlsafe(12)
        office_id = data.get('office_id')
        phone = str(data.get('phone') or '').strip()

        if not email or '@' not in email:
            return Response({'detail': 'Une adresse e-mail valide est obligatoire.'}, status=status.HTTP_400_BAD_REQUEST)
        if not first_name or not last_name:
            return Response({'detail': 'Le prénom et le nom sont obligatoires.'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email__iexact=email).exists():
            return Response({'detail': 'Un compte existe déjà avec cette adresse e-mail.'}, status=status.HTTP_400_BAD_REQUEST)
        if not office_id:
            return Response({'detail': 'Veuillez sélectionner le bureau de rattachement.'}, status=status.HTTP_400_BAD_REQUEST)

        office = Office.objects.select_related('island', 'city__island').filter(pk=office_id).first()
        if not office:
            return Response({'detail': 'Bureau introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        eff_island = office.effective_island
        role = (
            User.Role.ISLAND_MANAGER
            if office.office_type == Office.OfficeType.ISLAND
            else User.Role.CITY_MANAGER
        )
        username = f"{email.split('@')[0][:20]}_{uuid.uuid4().hex[:6]}"
        manager = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            phone=phone,
            role=role,
            island=eff_island.code if eff_island else User.Island.NGAZIDJA,
            city=office.city.name if office.city_id else '',
            origin_city=office.city if office.city_id else None,
            origin_verified=bool(office.city_id),
            email_verified=True,
            is_verified=True,
            is_association_member=True,
            created_by=request.user,
        )

        assignment = OfficeUser.objects.create(
            user=manager,
            office=office,
            title=str(data.get('title') or '').strip(),
            can_validate_registrations=bool(data.get('can_validate_registrations', True)),
            can_manage_municipal_offices=bool(
                data.get('can_manage_municipal_offices', office.office_type == Office.OfficeType.ISLAND)
            ) if office.office_type == Office.OfficeType.ISLAND else False,
            can_assign_mentors=bool(data.get('can_assign_mentors', True)),
            can_authorize_cross_territory=bool(data.get('can_authorize_cross_territory', False)),
            can_view_reports=bool(data.get('can_view_reports', True)),
            can_submit_reports=bool(data.get('can_submit_reports', True)),
            can_manage_staff=bool(data.get('can_manage_staff', False)),
            assigned_by=request.user,
        )

        record_admin_audit(
            request,
            action='territories.manager.create',
            target=f'{manager.email} -> {office.code}',
            status='OK',
        )

        return Response(
            {
                'user': AdminUserSerializer(manager).data,
                'assignment': OfficeUserSerializer(assignment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class TerritorialDashboardView(APIView):
    """
    Tableau de bord statistique territorial (National, Insulaire, Municipal)
    strictement filtré selon les autorisations et l'origine vérifiée.
    """

    permission_classes = [IsTerritorialManager]

    def get(self, request):
        scope = get_user_territorial_scope(request.user)
        island_filter = request.query_params.get('island_id')
        city_filter = request.query_params.get('city_id')

        # Validation stricte des filtres par rôle (400 si malformé, 403 si hors ressort)
        parsed_island_id = parse_positive_int_param(island_filter, 'island_id')
        parsed_city_id = parse_positive_int_param(city_filter, 'city_id')

        if not scope.is_national:
            if scope.level == 'MUNICIPAL':
                if parsed_island_id is not None:
                    raise PermissionDenied("Un bureau municipal ne peut pas filtrer sur d'autres îles.")
                if parsed_city_id is not None and parsed_city_id not in scope.city_ids:
                    raise PermissionDenied("Un bureau municipal ne peut pas consulter les données d'une autre ville.")
            elif scope.level == 'ISLAND':
                if parsed_island_id is not None and parsed_island_id not in scope.island_ids:
                    raise PermissionDenied("Un bureau insulaire ne peut pas consulter une autre île.")
                if parsed_city_id is not None and not can_manage_city(request.user, parsed_city_id):
                    raise PermissionDenied("Cette ville ne relève pas de votre île.")

        students_qs = scope_students_queryset(
            request.user,
            Student.objects.select_related('origin_city__island'),
        )
        mentors_qs = scope_volunteer_profiles_queryset(
            request.user,
            VolunteerProfile.objects.select_related('origin_city__island', 'user'),
        )
        pairings_qs = scope_pairings_queryset(
            request.user,
            Pairing.objects.select_related('student__origin_city__island', 'volunteer'),
        )
        sessions_qs = scope_sessions_queryset(request.user, TutoringSession.objects.all())
        offices_qs = scope_offices_queryset(
            request.user,
            Office.objects.select_related('island', 'city__island').annotate(
                active_managers_count=Count('office_users', filter=Q(office_users__is_active=True))
            ),
        )
        reports_qs = scope_reports_queryset(request.user, TerritorialReport.objects.select_related('office'))

        if parsed_island_id:
            students_qs = students_qs.filter(origin_city__island_id=parsed_island_id)
            mentors_qs = mentors_qs.filter(origin_city__island_id=parsed_island_id)
            pairings_qs = pairings_qs.filter(student__origin_city__island_id=parsed_island_id)
            sessions_qs = sessions_qs.filter(pairing__student__origin_city__island_id=parsed_island_id)
            offices_qs = offices_qs.filter(Q(island_id=parsed_island_id) | Q(city__island_id=parsed_island_id))

        if parsed_city_id:
            students_qs = students_qs.filter(origin_city_id=parsed_city_id)
            mentors_qs = mentors_qs.filter(origin_city_id=parsed_city_id)
            pairings_qs = pairings_qs.filter(student__origin_city_id=parsed_city_id)
            sessions_qs = sessions_qs.filter(pairing__student__origin_city_id=parsed_city_id)
            offices_qs = offices_qs.filter(city_id=parsed_city_id)

        active_paired_student_ids = set(
            pairings_qs.filter(status__in=[Pairing.Status.ACTIVE, Pairing.Status.REASSIGNMENT_REQUESTED])
            .values_list('student_id', flat=True)
        )
        total_students = students_qs.count()
        pending_students = students_qs.filter(registration_status=Student.RegistrationStatus.PENDING).count()
        validated_students = students_qs.filter(registration_status=Student.RegistrationStatus.VALIDATED).count()
        mentored_students = len(active_paired_student_ids)
        students_without_mentor = max(0, total_students - mentored_students)

        total_mentors = mentors_qs.count()
        verified_mentors = mentors_qs.filter(verification_status=VolunteerProfile.VerificationStatus.VERIFIED).count()
        available_mentors = mentors_qs.filter(
            verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
            is_available_for_new_student=True,
        ).count()

        sessions_total = sessions_qs.count()
        sessions_completed = sessions_qs.filter(status=TutoringSession.Status.COMPLETED).count()
        sessions_scheduled = sessions_qs.filter(status=TutoringSession.Status.SCHEDULED).count()
        sessions_missed = sessions_qs.filter(status=TutoringSession.Status.MISSED).count()

        # Répartitions géographiques autorisées
        students_by_island = []
        mentors_by_island = []
        if scope.is_national:
            for isl in Island.objects.filter(is_active=True).order_by('id'):
                students_by_island.append({
                    'island_id': isl.id,
                    'island_code': isl.code,
                    'island_name': isl.name,
                    'count': students_qs.filter(origin_city__island_id=isl.id).count(),
                })
                mentors_by_island.append({
                    'island_id': isl.id,
                    'island_code': isl.code,
                    'island_name': isl.name,
                    'count': mentors_qs.filter(origin_city__island_id=isl.id).count(),
                })

        cities_breakdown = []
        if scope.is_national or scope.level == 'ISLAND':
            city_filter_qs = City.objects.select_related('island').filter(is_active=True)
            if not scope.is_national:
                city_filter_qs = city_filter_qs.filter(island_id__in=scope.island_ids)
            if parsed_island_id:
                city_filter_qs = city_filter_qs.filter(island_id=parsed_island_id)
            for city in city_filter_qs.order_by('island__id', 'name'):
                c_students = students_qs.filter(origin_city_id=city.id).count()
                c_mentors = mentors_qs.filter(origin_city_id=city.id).count()
                if c_students or c_mentors or hasattr(city, 'municipal_office'):
                    cities_breakdown.append({
                        'city_id': city.id,
                        'city_name': city.name,
                        'island_id': city.island_id,
                        'island_code': city.island.code,
                        'island_name': city.island.name,
                        'students_count': c_students,
                        'mentors_count': c_mentors,
                        'has_municipal_office': hasattr(city, 'municipal_office'),
                    })

        offices_activity = []
        for office in offices_qs.order_by('office_type', 'name'):
            _annotate_office_metrics(office)
            eff_isl = office.effective_island
            offices_activity.append({
                'id': office.id,
                'code': office.code,
                'name': office.name,
                'office_type': office.office_type,
                'office_type_display': office.get_office_type_display(),
                'island_name': eff_isl.name if eff_isl else '',
                'city_name': office.city.name if office.city_id else '',
                'is_active': office.is_active,
                'managers_count': getattr(office, 'active_managers_count', 0),
                'students_count': getattr(office, 'scoped_students_count', 0),
                'mentors_count': getattr(office, 'scoped_mentors_count', 0),
                'active_pairings_count': getattr(office, 'scoped_active_pairings_count', 0),
            })

        unassigned_students_count = (
            Student.objects.filter(Q(origin_city__isnull=True) | Q(origin_verified=False)).count()
            if scope.is_national
            else 0
        )
        unassigned_mentors_count = (
            VolunteerProfile.objects.filter(Q(origin_city__isnull=True) | Q(origin_verified=False)).count()
            if scope.is_national
            else 0
        )

        return Response({
            'scope': scope.to_dict(),
            'summary': {
                'total_students': total_students,
                'registered_students': total_students,
                'validated_students': validated_students,
                'pending_validation_students': pending_students,
                'mentored_students': mentored_students,
                'students_without_mentor': students_without_mentor,
                'total_mentors': total_mentors,
                'verified_mentors': verified_mentors,
                'available_mentors': available_mentors,
                'active_offices': offices_qs.filter(is_active=True).count(),
                'active_pairings': pairings_qs.filter(status=Pairing.Status.ACTIVE).count(),
                'cross_territory_pairings': pairings_qs.filter(is_cross_territory=True).count(),
                'reports_total': reports_qs.count(),
                'reports_pending_ack': reports_qs.filter(status=TerritorialReport.Status.SUBMITTED).count(),
                'unassigned_students_count': unassigned_students_count,
                'unassigned_mentors_count': unassigned_mentors_count,
            },
            'sessions_stats': {
                'total': sessions_total,
                'completed': sessions_completed,
                'scheduled': sessions_scheduled,
                'missed': sessions_missed,
            },
            'students_by_island': students_by_island,
            'mentors_by_island': mentors_by_island,
            'cities_breakdown': cities_breakdown,
            'offices_activity': offices_activity,
        })


class UnassignedOriginsView(APIView):
    """
    Permet à l'administrateur national d'identifier et rattacher progressivement
    les anciens dossiers élèves et mentors sans ville d'origine vérifiée.
    """

    permission_classes = [IsNationalAdmin]

    def get(self, request):
        students = Student.objects.select_related('origin_city__island', 'parent').filter(
            Q(origin_city__isnull=True) | Q(origin_verified=False)
        ).order_by('-created_at')[:200]

        mentors = VolunteerProfile.objects.select_related('user', 'origin_city__island').filter(
            Q(origin_city__isnull=True) | Q(origin_verified=False)
        ).order_by('-created_at')[:200]

        return Response({
            'students': [
                {
                    'id': s.id,
                    'anonymous_code': s.anonymous_code,
                    'full_name': s.full_name,
                    'grade': s.grade,
                    'residence_island': s.get_island_display(),
                    'residence_city': s.city,
                    'origin_city_id': s.origin_city_id,
                    'origin_city_name': s.origin_city.name if s.origin_city_id else '',
                    'origin_verified': s.origin_verified,
                    'registration_status': s.registration_status,
                }
                for s in students
            ],
            'mentors': [
                {
                    'id': m.id,
                    'user_id': m.user_id,
                    'full_name': m.user.get_full_name() or m.user.email,
                    'email': m.user.email,
                    'residence_island': m.user.get_island_display(),
                    'residence_city': m.user.city,
                    'origin_city_id': m.origin_city_id,
                    'origin_city_name': m.origin_city.name if m.origin_city_id else '',
                    'origin_verified': m.origin_verified,
                    'verification_status': m.verification_status,
                }
                for m in mentors
            ],
        })


class AssignOriginCityView(APIView):
    """Rattache explicitement un élève ou un mentor à sa ville d'origine vérifiée."""

    permission_classes = [IsNationalAdmin]

    def post(self, request):
        entity_type = (request.data.get('entity_type') or '').strip().lower()
        entity_id = request.data.get('entity_id')
        origin_city_id = request.data.get('origin_city_id')
        verify = bool(request.data.get('verify', True))

        if entity_type not in ('student', 'mentor') or not entity_id or not origin_city_id:
            return Response(
                {'detail': 'entity_type (student|mentor), entity_id et origin_city_id sont obligatoires.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        city = City.objects.select_related('island').filter(pk=origin_city_id, is_active=True).first()
        if not city:
            return Response({'detail': 'Ville introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        now = timezone.now()
        if entity_type == 'student':
            student = Student.objects.filter(pk=entity_id).first()
            if not student:
                return Response({'detail': 'Élève introuvable.'}, status=status.HTTP_404_NOT_FOUND)
            student.origin_city = city
            student.origin_verified = verify
            student.origin_verified_by = request.user if verify else None
            student.origin_verified_at = now if verify else None
            student.save(update_fields=['origin_city', 'origin_verified', 'origin_verified_by', 'origin_verified_at'])
            target_label = f'student:{student.anonymous_code}->{city.name}'
        else:
            mentor = VolunteerProfile.objects.select_related('user').filter(pk=entity_id).first()
            if not mentor:
                return Response({'detail': 'Mentor introuvable.'}, status=status.HTTP_404_NOT_FOUND)
            mentor.origin_city = city
            mentor.origin_verified = verify
            mentor.origin_verified_by = request.user if verify else None
            mentor.origin_verified_at = now if verify else None
            mentor.save(update_fields=['origin_city', 'origin_verified', 'origin_verified_by', 'origin_verified_at'])
            mentor.user.origin_city = city
            mentor.user.origin_verified = verify
            mentor.user.save(update_fields=['origin_city', 'origin_verified'])
            target_label = f'mentor:{mentor.user.email}->{city.name}'

        record_admin_audit(
            request,
            action='territories.origin.assign',
            target=target_label,
            status='OK',
            details=f'verified={verify}, island={city.island.code}',
        )
        return Response({'detail': 'Rattachement territorial enregistré.', 'city': CitySerializer(city).data})


class TerritorialReportListCreateView(generics.ListCreateAPIView):
    """Rapports de suivi transmis des bureaux municipaux vers le bureau insulaire."""

    serializer_class = TerritorialReportSerializer
    permission_classes = [IsTerritorialManager]
    pagination_class = None

    def get_queryset(self):
        qs = TerritorialReport.objects.select_related(
            'office__island',
            'office__city__island',
            'recipient_office',
            'submitted_by',
            'reviewed_by',
        )
        return scope_reports_queryset(self.request.user, qs)

    def perform_create(self, serializer):
        scope = get_user_territorial_scope(self.request.user)
        office = serializer.validated_data.get('office')
        if not scope.is_national:
            if not (scope.can_submit_reports and office.id in scope.office_ids):
                raise PermissionDenied("Vous ne pouvez transmettre un rapport que pour votre bureau de rattachement.")

        recipient_office = serializer.validated_data.get('recipient_office')
        if recipient_office is None and office.office_type == Office.OfficeType.MUNICIPAL and office.city_id:
            recipient_office = Office.objects.filter(
                office_type=Office.OfficeType.ISLAND,
                island_id=office.city.island_id,
                is_active=True,
            ).first()

        _annotate_office_metrics(office)
        snapshot = {
            'students_count': getattr(office, 'scoped_students_count', 0),
            'mentors_count': getattr(office, 'scoped_mentors_count', 0),
            'active_pairings_count': getattr(office, 'scoped_active_pairings_count', 0),
        }
        report = serializer.save(
            submitted_by=self.request.user,
            recipient_office=recipient_office,
            metrics_snapshot=snapshot,
        )
        record_admin_audit(
            self.request,
            action='territories.report.submit',
            target=f'{office.code}:{report.period_label}',
            status='OK',
        )


class TerritorialReportDetailView(generics.RetrieveUpdateAPIView):
    """Consultation et visa d'un rapport municipal par le bureau insulaire ou l'admin national."""

    serializer_class = TerritorialReportSerializer
    permission_classes = [IsTerritorialManager]

    def get_queryset(self):
        qs = TerritorialReport.objects.select_related(
            'office__island',
            'office__city__island',
            'recipient_office',
            'submitted_by',
            'reviewed_by',
        )
        return scope_reports_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        report = self.get_object()
        scope = get_user_territorial_scope(self.request.user)
        if not scope.is_national:
            if scope.level == 'MUNICIPAL' and report.status == TerritorialReport.Status.ACKNOWLEDGED:
                raise PermissionDenied("Un rapport déjà visé par le bureau insulaire ne peut plus être modifié.")
            if scope.level == 'ISLAND' and not can_manage_island(self.request.user, report.office.effective_island.id if report.office.effective_island else None):
                raise PermissionDenied("Vous ne pouvez viser que les rapports de votre île.")

        extra = {}
        new_status = serializer.validated_data.get('status')
        if new_status == TerritorialReport.Status.ACKNOWLEDGED:
            if not (scope.is_national or scope.level == 'ISLAND'):
                raise PermissionDenied("Seul le bureau insulaire ou l'administrateur national peut viser un rapport.")
            extra['reviewed_by'] = self.request.user
            extra['reviewed_at'] = timezone.now()

        updated = serializer.save(**extra)
        record_admin_audit(
            self.request,
            action='territories.report.review',
            target=f'report:#{updated.id}',
            status='OK',
            details=f'status={updated.status}',
        )
