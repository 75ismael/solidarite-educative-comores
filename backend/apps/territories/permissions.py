from rest_framework import permissions
from .scoping import get_user_territorial_scope


class IsNationalAdmin(permissions.BasePermission):
    """Autorise uniquement l'administration nationale (ADMIN, TECH, superuser)."""

    def has_permission(self, request, view):
        u = request.user
        return bool(
            u
            and u.is_authenticated
            and (getattr(u, 'role', '') in ('ADMIN', 'TECH') or u.is_superuser)
        )


class IsTerritorialManager(permissions.BasePermission):
    """Autorise tout responsable territorial actif (National, Insulaire, Municipal)."""

    def has_permission(self, request, view):
        scope = get_user_territorial_scope(request.user)
        return bool(request.user and request.user.is_authenticated and scope.is_manager)


class IsTerritorialValidator(permissions.BasePermission):
    """Autorise uniquement les responsables habilités à valider les inscriptions."""

    def has_permission(self, request, view):
        scope = get_user_territorial_scope(request.user)
        return bool(
            request.user
            and request.user.is_authenticated
            and scope.is_manager
            and scope.can_validate_registrations
        )


class IsTerritorialMentorAssigner(permissions.BasePermission):
    """Autorise uniquement les responsables habilités à affecter des mentors."""

    def has_permission(self, request, view):
        scope = get_user_territorial_scope(request.user)
        return bool(
            request.user
            and request.user.is_authenticated
            and scope.is_manager
            and scope.can_assign_mentors
        )
