from rest_framework.test import APITestCase

from .models import Role, User


class UserWorkflowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user("admin", email="admin@example.test", role=Role.ADMIN)
        cls.user = User.objects.create_user("regular", "regular@example.test", "ExamplePass@123")

    def test_login_refresh_and_logout(self):
        login = self.client.post("/api/auth/login/", {"username": "regular", "password": "ExamplePass@123"})
        self.assertEqual(login.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + login.data["access"])
        self.assertEqual(self.client.get("/api/auth/me/").data["username"], "regular")
        payload = {"refresh": login.data["refresh"]}
        refreshed = self.client.post("/api/auth/refresh/", payload)
        self.assertEqual(refreshed.status_code, 200)
        self.assertIn("access", refreshed.data)
        self.assertEqual(self.client.post("/api/auth/logout/", payload).status_code, 204)
        self.assertEqual(self.client.post("/api/auth/refresh/", payload).status_code, 401)
        self.assertEqual(self.client.post("/api/auth/logout/", {"refresh": 12}).status_code, 400)

    def test_admin_creates_updates_disables_removes_and_paginates_users(self):
        payload = {
            "username": "newagent", "email": "newagent@example.test",
            "password": "AnotherPass@123", "role": Role.SUPPORT_AGENT,
        }
        self.client.force_authenticate(self.user)
        self.assertEqual(self.client.post("/api/admin/users/", payload).status_code, 403)
        self.assertEqual(self.client.get("/api/agents/").status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post("/api/admin/users/", {**payload, "role": "BAD"}).status_code, 400)
        response = self.client.post("/api/admin/users/", payload)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertNotIn("password", response.data)
        account = User.objects.get(pk=response.data["id"])
        self.assertTrue(account.check_password(payload["password"]))
        self.assertEqual(account.role, Role.SUPPORT_AGENT)
        self.assertIn(account.id, [agent["id"] for agent in self.client.get("/api/agents/").data["results"]])
        path = f"/api/admin/users/{account.id}/"
        self.assertEqual(self.client.patch(path, {"is_active": False}).status_code, 200)
        self.assertEqual(self.client.get("/api/agents/").data["count"], 0)
        self.assertEqual(self.client.patch(path, {"role": Role.USER}).data["role"], Role.USER)
        User.objects.bulk_create([User(username=f"user{i}", email=f"user{i}@example.test") for i in range(10)])
        self.assertEqual(len(self.client.get("/api/admin/users/?page=2").data["results"]), 3)
        self.assertEqual(self.client.delete(path).status_code, 204)
        self.assertFalse(User.objects.filter(pk=account.id).exists())

    def test_registration_cannot_choose_admin_role(self):
        response = self.client.post("/api/auth/register/", {
            "username": "register", "email": "register@example.test", "password": "DifferentPass@123", "role": Role.ADMIN,
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(User.objects.get(username="register").role, Role.USER)
