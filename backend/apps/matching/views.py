from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.accounts.models import User
from apps.accounts.permissions import IsAdminOrCoordinator
from apps.admin_dashboard.services import record_admin_audit
from apps.core.emails import send_pairing_welcome_notification, send_liaison_note_notification
from apps.pedagogy.models import SupportRequest
from apps.safeguarding.models import Alert
from apps.territories.models import Office
from apps.territories.scoping import (
    evaluate_pairing_territory,
    get_user_territorial_scope,
    scope_pairings_queryset,
    scope_support_requests_queryset,
    validate_territorial_query_params,
)
from .models import Pairing, PairingHistory, LiaisonNote
from .serializers import PairingSerializer, PairingHistorySerializer, LiaisonNoteSerializer
from .services import calculate_match_suggestions


def _is_coordinator_or_admin(user) -> bool:
    return get_user_territorial_scope(user).is_manager


def _resolve_student_office(student):
    if not student or not student.origin_city_id:
        return None
    mun = Office.objects.filter(
        office_type=Office.OfficeType.MUNICIPAL,
        city_id=student.origin_city_id,
        is_active=True,
    ).first()
    if mun:
        return mun
    return Office.objects.filter(
        office_type=Office.OfficeType.ISLAND,
        island_id=student.origin_city.island_id,
        is_active=True,
    ).first()


class PairingListCreateView(generics.ListCreateAPIView):
    serializer_class = PairingSerializer

    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminOrCoordinator()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = Pairing.objects.select_related(
            'student__origin_city__island',
            'volunteer',
            'coordinator',
            'subject',
            'support_request',
            'origin_office',
        ).prefetch_related('notes__author')
        qs = scope_pairings_queryset(self.request.user, qs)
        return validate_territorial_query_params(
            self.request,
            qs,
            island_field='student__origin_city__island_id',
            city_field='student__origin_city_id',
        )

    def perform_create(self, serializer):
        student = serializer.validated_data.get('student')
        volunteer = serializer.validated_data.get('volunteer')
        cross_reason = (self.request.data.get('cross_territory_reason') or '').strip()

        allowed, err_msg, assign_scope, is_cross = evaluate_pairing_territory(
            self.request.user,
            student,
            volunteer,
            cross_territory_reason=cross_reason,
        )
        if not allowed:
            raise PermissionDenied(err_msg)

        origin_office = _resolve_student_office(student)
        pairing = serializer.save(
            coordinator=self.request.user,
            assignment_scope=assign_scope,
            is_cross_territory=is_cross,
            cross_territory_authorized_by=self.request.user if is_cross else None,
            cross_territory_reason=cross_reason if is_cross else '',
            origin_office=origin_office,
        )
        if pairing.support_request:
            req = pairing.support_request
            req.status = SupportRequest.Status.MATCHED
            req.save(update_fields=['status'])

        scope_label = pairing.get_assignment_scope_display()
        history_comment = (
            f"Binôme créé par {self.request.user.get_full_name() or self.request.user.username} "
            f"(périmètre : {scope_label})."
        )
        if is_cross and cross_reason:
            history_comment += f" Motif inter-territorial : {cross_reason}"

        PairingHistory.objects.create(
            pairing=pairing,
            action="Création du binôme",
            performed_by=self.request.user,
            comment=history_comment,
        )
        record_admin_audit(
            self.request,
            action='matching.pairing.create',
            target=f'{student.anonymous_code}->{volunteer.email}',
            status='OK',
            details=f'scope={assign_scope}, cross={is_cross}',
        )

        send_pairing_welcome_notification(pairing)


class PairingDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = PairingSerializer

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated()]
        return [IsAdminOrCoordinator()]

    def get_queryset(self):
        qs = Pairing.objects.select_related(
            'student__origin_city__island',
            'volunteer',
            'coordinator',
            'subject',
            'support_request',
            'origin_office',
        ).prefetch_related('notes__author')
        return scope_pairings_queryset(self.request.user, qs)

    def perform_update(self, serializer):
        instance = self.get_object()
        student = serializer.validated_data.get('student', instance.student)
        volunteer = serializer.validated_data.get('volunteer', instance.volunteer)
        if student != instance.student or volunteer != instance.volunteer:
            cross_reason = (
                self.request.data.get('cross_territory_reason')
                or instance.cross_territory_reason
                or ''
            ).strip()
            allowed, err_msg, assign_scope, is_cross = evaluate_pairing_territory(
                self.request.user,
                student,
                volunteer,
                cross_territory_reason=cross_reason,
            )
            if not allowed:
                raise PermissionDenied(err_msg)
            serializer.save(
                assignment_scope=assign_scope,
                is_cross_territory=is_cross,
                cross_territory_authorized_by=self.request.user if is_cross else None,
                cross_territory_reason=cross_reason if is_cross else '',
                origin_office=_resolve_student_office(student),
            )
            return
        serializer.save()


class LiaisonNoteListCreateView(generics.ListCreateAPIView):
    serializer_class = LiaisonNoteSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        pairing_id = self.kwargs.get('pairing_id')
        user = self.request.user
        allowed_pairings = scope_pairings_queryset(user, Pairing.objects.filter(pk=pairing_id))
        return LiaisonNote.objects.select_related('author', 'pairing__student').filter(
            pairing__in=allowed_pairings
        )

    def perform_create(self, serializer):
        pairing_id = self.kwargs.get('pairing_id')
        pairing = get_object_or_404(Pairing.objects.select_related('student'), pk=pairing_id)
        if not scope_pairings_queryset(self.request.user, Pairing.objects.filter(pk=pairing.pk)).exists():
            raise PermissionDenied("Vous n'êtes pas autorisé à écrire dans le carnet de liaison de ce binôme.")
        note = serializer.save(pairing=pairing, author=self.request.user)
        send_liaison_note_notification(note)


class MatchingSuggestionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, request_id):
        scope = get_user_territorial_scope(request.user)
        if not scope.is_manager:
            return Response(
                {'detail': 'Accès réservé à l\'équipe de coordination territoriale.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        req_allowed = scope_support_requests_queryset(
            request.user,
            SupportRequest.objects.filter(pk=request_id),
        ).exists()
        if not req_allowed:
            raise PermissionDenied("Cette demande de soutien ne relève pas de votre ressort territorial.")

        scope_mode = request.query_params.get('scope', 'auto')
        suggestions = calculate_match_suggestions(
            request_id,
            scope_mode=scope_mode,
            requesting_user=request.user,
        )
        return Response({'request_id': request_id, 'scope_mode': scope_mode, 'suggestions': suggestions})


class ReassignPairingView(APIView):
    """
    Réattribution d'un binôme à un nouveau bénévole :
    - Respecte strictement le ressort territorial et les autorisations intercommunales/interinsulaires
    - Clôture de l'ancien binôme au statut COMPLETED avec historique complet
    - Création d'un nouveau binôme actif pour le nouveau bénévole
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pairing_id):
        scope = get_user_territorial_scope(request.user)
        if not scope.is_manager or not scope.can_assign_mentors:
            return Response(
                {'detail': 'Action réservée aux responsables habilités à affecter des mentors.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        old_pairing = scope_pairings_queryset(
            request.user,
            Pairing.objects.select_related('student__origin_city__island', 'volunteer', 'subject', 'support_request'),
        ).filter(pk=pairing_id).first()
        if not old_pairing:
            return Response({'detail': 'Binôme introuvable dans votre ressort territorial.'}, status=status.HTTP_404_NOT_FOUND)

        new_volunteer_id = request.data.get('new_volunteer_id')
        reason = request.data.get('reason', '').strip()
        cross_reason = (request.data.get('cross_territory_reason') or reason).strip()
        weekly_frequency = request.data.get('weekly_frequency', '').strip() or old_pairing.weekly_frequency

        if not new_volunteer_id:
            return Response(
                {'detail': 'Veuillez sélectionner le nouveau bénévole.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            new_volunteer = User.objects.get(pk=new_volunteer_id, role=User.Role.VOLUNTEER)
        except User.DoesNotExist:
            return Response(
                {'detail': 'Bénévole sélectionné introuvable ou invalide.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_volunteer.id == old_pairing.volunteer.id:
            return Response(
                {'detail': 'Le nouveau bénévole doit être différent du tuteur actuel.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed, err_msg, assign_scope, is_cross = evaluate_pairing_territory(
            request.user,
            old_pairing.student,
            new_volunteer,
            cross_territory_reason=cross_reason,
        )
        if not allowed:
            raise PermissionDenied(err_msg)

        old_volunteer = old_pairing.volunteer

        old_pairing.status = Pairing.Status.COMPLETED
        old_pairing.end_date = timezone.now().date()
        old_pairing.save(update_fields=['status', 'end_date', 'updated_at'])

        PairingHistory.objects.create(
            pairing=old_pairing,
            action="Clôture pour transfert de binôme",
            performed_by=request.user,
            comment=f"Accompagnement clôturé pour réattribution à {new_volunteer.get_full_name() or new_volunteer.username}. Motif : {reason or 'Passation de relais'}",
        )

        new_pairing = Pairing.objects.create(
            student=old_pairing.student,
            volunteer=new_volunteer,
            coordinator=request.user,
            subject=old_pairing.subject,
            support_request=old_pairing.support_request,
            status=Pairing.Status.ACTIVE,
            weekly_frequency=weekly_frequency,
            general_goals=old_pairing.general_goals,
            assignment_scope=assign_scope,
            is_cross_territory=is_cross,
            cross_territory_authorized_by=request.user if is_cross else None,
            cross_territory_reason=cross_reason if is_cross else '',
            origin_office=_resolve_student_office(old_pairing.student),
        )

        PairingHistory.objects.create(
            pairing=new_pairing,
            action="Prise de relais (Transfert)",
            performed_by=request.user,
            comment=f"Reprise de l'accompagnement après passation de {old_volunteer.get_full_name() or old_volunteer.username}. Motif : {reason or 'Passation de relais'}",
        )
        record_admin_audit(
            request,
            action='matching.pairing.reassign',
            target=f'{old_pairing.student.anonymous_code}->{new_volunteer.email}',
            status='OK',
            details=f'scope={assign_scope}, cross={is_cross}',
        )

        send_pairing_welcome_notification(new_pairing)

        return Response(PairingSerializer(new_pairing, context={'request': request}).data, status=status.HTTP_201_CREATED)


class RequestPairingChangeView(APIView):
    """
    Permet à une famille, un élève, un bénévole ou un responsable territorial de solliciter
    le changement de bénévole pour un élève avec motif explicite.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pairing_id):
        pairing = scope_pairings_queryset(
            request.user,
            Pairing.objects.select_related('student', 'support_request'),
        ).filter(pk=pairing_id).first()
        if not pairing:
            return Response(
                {'detail': 'Binôme introuvable ou accès non autorisé.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        reason = request.data.get('reason', '').strip()
        if not reason:
            return Response(
                {'detail': 'Veuillez préciser le motif de la demande de changement.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pairing.status = Pairing.Status.REASSIGNMENT_REQUESTED
        pairing.change_reason = reason
        pairing.save(update_fields=['status', 'change_reason', 'updated_at'])

        if pairing.support_request:
            pairing.support_request.status = SupportRequest.Status.REASSIGNMENT_REQUESTED
            pairing.support_request.save(update_fields=['status', 'updated_at'])

        PairingHistory.objects.create(
            pairing=pairing,
            action="Demande de changement de bénévole",
            performed_by=user,
            comment=f"Demande formulée par {user.get_full_name() or user.username} ({user.get_role_display()}). Motif : {reason}",
        )

        Alert.objects.create(
            alert_type=Alert.AlertType.PAIRING_INTERRUPTED,
            severity=Alert.Severity.WARNING,
            pairing=pairing,
            student=pairing.student,
            title=f"Demande de changement de tuteur : {pairing.student.full_name} ({pairing.student.anonymous_code})",
            description=f"La famille ou le tuteur sollicite une réattribution. Motif : {reason}",
        )

        return Response(PairingSerializer(pairing, context={'request': request}).data, status=status.HTTP_200_OK)

