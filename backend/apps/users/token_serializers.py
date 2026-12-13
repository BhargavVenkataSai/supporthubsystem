from rest_framework_simplejwt.serializers import TokenObtainPairSerializer


class RoleTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Adds role/username claims to the JWT so the frontend can render
    role-based UI without an extra round trip (parity with the Java
    JwtTokenProvider, which embeds the role in the token too)."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["username"] = user.username
        token["role"] = user.role
        token["email"] = user.email
        return token
