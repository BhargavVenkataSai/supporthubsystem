"""
Seeds a default admin/agent/user set, mirroring the Java project's
DataInitializer so the app is usable immediately after migrate.

Usage: python manage.py seed_demo_data
"""
from django.core.management.base import BaseCommand

from apps.users.models import Role, User


class Command(BaseCommand):
    help = "Seed default admin, support agent, and regular user accounts."

    def handle(self, *args, **options):
        demo_accounts = [
            dict(username="admin", email="admin@ticketsystem.local", password="Admin@123", role=Role.ADMIN, is_staff=True, is_superuser=True),
            dict(username="agent", email="agent@ticketsystem.local", password="Agent@123", role=Role.SUPPORT_AGENT),
            dict(username="user", email="user@ticketsystem.local", password="User@123", role=Role.USER),
        ]
        for acc in demo_accounts:
            if User.objects.filter(username=acc["username"]).exists():
                self.stdout.write(f"  - {acc['username']} already exists, skipping")
                continue
            password = acc.pop("password")
            user = User(**acc)
            user.set_password(password)
            user.save()
            self.stdout.write(self.style.SUCCESS(f"  + created {user.username} ({user.role})"))

        self.stdout.write(self.style.SUCCESS("Seed complete. Logins: admin/Admin@123, agent/Agent@123, user/User@123"))
