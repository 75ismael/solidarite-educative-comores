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
        return bool(
            request.user and request.user.is_authenticated and
            (request.user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or request.user.is_staff)
        )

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
