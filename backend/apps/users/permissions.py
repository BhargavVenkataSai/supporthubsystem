from rest_framework.permissions import BasePermission

from .models import Role


class IsAdmin(BasePermission):
    """Only admins may pass."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == Role.ADMIN)


class IsAgentOrAdmin(BasePermission):
    """Support agents and admins may pass."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in (Role.SUPPORT_AGENT, Role.ADMIN)
        )
