from rest_framework import permissions

class IsAdminOrTech(permissions.BasePermission):
    """Autorise uniquement les administrateurs, l'équipe technique, staff ou superuser."""
    def has_permission(self, request, view):
        u = request.user
        return bool(
            u
            and u.is_authenticated
            and (getattr(u, 'role', '') in ['TECH', 'ADMIN'] or u.is_staff or u.is_superuser)
        )


class IsAdminOrCoordinator(permissions.BasePermission):
    def has_permission(self, request, view):
        u = request.user
        if not (u and u.is_authenticated):
            return False
        if u.role in ['TECH', 'ADMIN', 'COORDINATOR'] or u.is_superuser:
            return True
        if u.role in ['ISLAND_MANAGER', 'CITY_MANAGER']:
            from apps.territories.scoping import get_user_territorial_scope
            return get_user_territorial_scope(u).is_manager
        return bool(u.is_staff)


def is_family_intake_operator(user) -> bool:
    """Autorise les coordinateurs/admins, responsables territoriaux actifs ou bénévoles habilités."""
    if not (user and user.is_authenticated):
        return False
    if user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_superuser:
        return True
    if user.role in ['ISLAND_MANAGER', 'CITY_MANAGER']:
        from apps.territories.scoping import get_user_territorial_scope
        return get_user_territorial_scope(user).is_manager
    if user.is_staff:
        return True
    return bool(user.role == 'VOLUNTEER' and getattr(user, 'can_register_families', False))


class IsFamilyIntakeOperator(permissions.BasePermission):
    """Autorise la saisie ou l'import de dossiers Famille & Élève par un opérateur habilité."""

    def has_permission(self, request, view):
        return is_family_intake_operator(request.user)

class IsSafeguardingOfficer(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and
            (request.user.role in ['SAFEGUARDING_OFFICER', 'ADMIN'] or request.user.is_superuser)
        )

class IsFinancialOfficer(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and
            (request.user.role in ['FINANCIAL_OFFICER', 'ADMIN'] or request.user.is_superuser)
        )

class IsVolunteer(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and
            request.user.role == 'VOLUNTEER'
        )

class IsParentOrTeacher(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and
            request.user.role in ['PARENT', 'TEACHER']
        )
