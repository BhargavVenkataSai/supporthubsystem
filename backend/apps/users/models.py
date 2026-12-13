from django.contrib.auth.models import AbstractUser
from django.db import models


class Role(models.TextChoices):
    """Mirrors the Java `Role` enum (USER, SUPPORT_AGENT, ADMIN)."""
    USER = "USER", "User"
    SUPPORT_AGENT = "SUPPORT_AGENT", "Support Agent"
    ADMIN = "ADMIN", "Admin"


class User(AbstractUser):
    """Custom user with a role field, replacing the Java `User` entity."""
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.USER)
    email = models.EmailField(unique=True)

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = ["email"]

    def __str__(self):
        return f"{self.username} ({self.role})"

    @property
    def is_admin(self):
        return self.role == Role.ADMIN

    @property
    def is_support_agent(self):
        return self.role == Role.SUPPORT_AGENT
