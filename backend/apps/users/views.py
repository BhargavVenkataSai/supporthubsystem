from rest_framework import generics, permissions, status
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Role, User
from .permissions import IsAdmin
from .serializers import (
    AdminUserCreateSerializer,
    AdminUserUpdateSerializer,
    AgentSerializer,
    RegisterSerializer,
    UserSerializer,
)
from .token_serializers import RoleTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    """POST /api/auth/register/ — public sign-up, always creates a USER."""
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class LoginView(TokenObtainPairView):
    """POST /api/auth/login/ — JWT login; embeds role/username in the token."""
    serializer_class = RoleTokenObtainPairSerializer
    permission_classes = [permissions.AllowAny]


class MeView(APIView):
    """GET /api/auth/me/ — the current authenticated user."""

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class LogoutView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        try:
            RefreshToken(request.data.get("refresh") or "").blacklist()
        except (TokenError, TypeError, AttributeError):
            return Response({"detail": "Invalid refresh token."}, status=400)
        return Response(status=204)


class AgentListView(generics.ListAPIView):
    queryset = User.objects.filter(role=Role.SUPPORT_AGENT, is_active=True).order_by("username")
    serializer_class = AgentSerializer

    def get(self, request, *args, **kwargs):
        if request.user.role not in (Role.ADMIN, Role.SUPPORT_AGENT):
            self.permission_denied(request)
        return super().get(request, *args, **kwargs)


class AdminUserListView(generics.ListCreateAPIView):
    """GET /api/admin/users/ — admin: view/manage all users."""
    queryset = User.objects.all().order_by("-date_joined", "-id")
    serializer_class = UserSerializer
    permission_classes = [IsAdmin]


    def get_serializer_class(self):
        return AdminUserCreateSerializer if self.request.method == "POST" else UserSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(UserSerializer(serializer.save()).data, status=201)


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    """PATCH/DELETE /api/admin/users/<id>/ — admin: assign roles, deactivate, or remove a user."""
    queryset = User.objects.all()
    permission_classes = [IsAdmin]

    def get_serializer_class(self):
        if self.request.method in ("PATCH", "PUT"):
            return AdminUserUpdateSerializer
        return UserSerializer
