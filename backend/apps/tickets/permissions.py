from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.users.models import Role


class IsOwnerAgentOrAdmin(BasePermission):
    """Users can only manage their own tickets; agents can manage tickets
    assigned to them; admins can manage everything."""

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == Role.ADMIN:
            return True
        if user.role == Role.SUPPORT_AGENT:
            return obj.assignee_id == user.id or request.method in SAFE_METHODS
        return obj.owner_id == user.id
