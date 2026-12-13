import tempfile

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.tickets.models import Priority, Ticket
from apps.users.models import Role, User


class TicketWorkflowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.owner = User.objects.create_user("owner", email="owner@example.test")
        cls.other = User.objects.create_user("other", email="other@example.test")
        cls.admin = User.objects.create_user("admin", email="admin@example.test", role=Role.ADMIN)
        cls.agent = User.objects.create_user("agent", email="agent@example.test", role=Role.SUPPORT_AGENT)
        cls.second_agent = User.objects.create_user("second", email="second@example.test", role=Role.SUPPORT_AGENT)

    def test_owner_admin_agent_workflow(self):
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            self.client.force_authenticate(self.owner)
            response = self.client.post("/api/tickets/", {
                "subject": "Printer jam", "description": "Tray 1", "priority": "HIGH",
                "attachment": SimpleUploadedFile("initial.txt", b"initial"),
            }, format="multipart")
            self.assertEqual(response.status_code, 201, response.data)
            path = f"/api/tickets/{response.data['id']}/"
            self.assertEqual(self.client.patch(path, {"priority": "URGENT"}).data["priority"], "URGENT")
            upload = self.client.post(path + "attachments/", {"file": SimpleUploadedFile("test.txt", b"private data")})
            self.assertEqual(upload.status_code, 201, upload.data)
            files = self.client.get(path + "attachments/").data
            self.assertEqual([file["name"] for file in files], ["initial.txt", "test.txt"])
            download_path = path + f"attachments/{upload.data['id']}/"
            result = self.client.get(download_path)
            self.assertEqual(result.status_code, 200)
            self.assertIn("attachment;", result["Content-Disposition"])
            self.assertEqual(b"".join(result.streaming_content), b"private data")
            for comment in range(11):
                self.assertEqual(self.client.post(path + "comments/", {"body": f"Note {comment}"}).status_code, 201)
            self.assertEqual(self.client.get(path + "comments/").data["results"][0]["body"], "Note 0")
            self.assertEqual(self.client.get(path + "comments/?page=2").data["results"][0]["body"], "Note 10")

            self.client.force_authenticate(self.admin)
            with self.captureOnCommitCallbacks(execute=True):
                self.assertEqual(self.client.post(path + "assign/", {"assignee_id": self.agent.id}).status_code, 200)
            self.assertEqual(sorted(message.to[0] for message in mail.outbox), [self.agent.email, self.owner.email])

            self.client.force_authenticate(self.agent)
            self.assertEqual(self.client.get("/api/agents/").status_code, 200)
            self.assertEqual(self.client.get("/api/admin/users/").status_code, 403)
            self.assertEqual(self.client.post(path + "status/", {"status": "RESOLVED"}).status_code, 400)
            with self.captureOnCommitCallbacks(execute=True):
                self.assertEqual(self.client.post(path + "status/", {"status": "IN_PROGRESS"}).status_code, 200)
                self.assertEqual(self.client.post(path + "assign/", {"assignee_id": self.second_agent.id}).status_code, 200)
            self.assertEqual(mail.outbox[-1].to, [self.second_agent.email])
            self.assertEqual(self.client.get(path).status_code, 404)

            self.client.force_authenticate(self.second_agent)
            self.assertEqual(self.client.post(path + "status/", {"status": "RESOLVED"}).status_code, 200)
            self.client.force_authenticate(self.owner)
            for stars in ["invalid", 0, 6, 3.5]:
                self.assertEqual(self.client.post(path + "rating/", {"stars": stars}).status_code, 400)
            self.assertEqual(self.client.post(path + "rating/", {"stars": 5, "feedback": "Fixed"}).status_code, 201)
            self.assertEqual(self.client.post(path + "rating/", {"stars": 1}).status_code, 409)
            self.assertEqual(self.client.get(path + "rating/").data["stars"], 5)

            for user in [self.other, None]:
                self.client.force_authenticate(user)
                for route in [path, path + "attachments/", download_path, path + "comments/", path + "rating/"]:
                    self.assertIn(self.client.get(route).status_code, [401, 403, 404])

    def test_list_search_filters_priority_order_and_pagination(self):
        for priority in Priority.values:
            Ticket.objects.bulk_create([
                Ticket(owner=self.owner, assignee=self.agent, subject="Printer", priority=priority)
                for _ in range(3)
            ])
        Ticket.objects.create(owner=self.other, subject="Printer")
        self.client.force_authenticate(self.owner)
        response = self.client.get("/api/tickets/", {"search": "agent", "status": "open", "ordering": "-priority"})
        self.assertEqual(response.data["count"], 12)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertEqual([ticket["priority"] for ticket in response.data["results"][:3]], ["URGENT"] * 3)
        self.assertEqual(self.client.get("/api/tickets/?page=2").data["count"], 12)
        self.assertEqual(self.client.get("/api/tickets/?priority=high").data["count"], 3)
        self.assertEqual(self.client.get(f"/api/tickets/?assignee={self.agent.id}").data["count"], 12)

    def test_file_size_limit_and_ticket_binding(self):
        first = Ticket.objects.create(owner=self.owner, subject="First")
        second = Ticket.objects.create(owner=self.owner, subject="Second")
        self.client.force_authenticate(self.owner)
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            path = f"/api/tickets/{first.id}/attachments/"
            upload = self.client.post(path, {"file": SimpleUploadedFile("one.txt", b"x")})
            self.assertEqual(upload.status_code, 201)
            self.assertEqual(self.client.get(f"/api/tickets/{second.id}/attachments/{upload.data['id']}/").status_code, 404)
            oversized = SimpleUploadedFile("large.txt", b"x" * (10 * 1024 * 1024 + 1))
            self.assertEqual(self.client.post(path, {"file": oversized}).status_code, 400)
