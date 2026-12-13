from uuid import uuid4

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Priority(models.TextChoices):
    LOW = "LOW", "Low"
    MEDIUM = "MEDIUM", "Medium"
    HIGH = "HIGH", "High"
    URGENT = "URGENT", "Urgent"


class Status(models.TextChoices):
    OPEN = "OPEN", "Open"
    IN_PROGRESS = "IN_PROGRESS", "In Progress"
    RESOLVED = "RESOLVED", "Resolved"
    CLOSED = "CLOSED", "Closed"


# Valid forward transitions, mirroring the Java TicketService's status
# transition validation: Open -> In Progress -> Resolved -> Closed.
# Admins bypass this (enforced in the view, not the model).
ALLOWED_TRANSITIONS = {
    Status.OPEN: {Status.IN_PROGRESS, Status.CLOSED},
    Status.IN_PROGRESS: {Status.RESOLVED, Status.OPEN, Status.CLOSED},
    Status.RESOLVED: {Status.CLOSED, Status.IN_PROGRESS},
    Status.CLOSED: set(),
}


class Ticket(models.Model):
    subject = models.CharField(max_length=200)
    description = models.TextField()
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=15, choices=Status.choices, default=Status.OPEN)

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_tickets"
    )
    assignee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_tickets",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"#{self.id} {self.subject} ({self.status})"

    def transition_to(self, new_status: str, *, force: bool = False):
        """Move to `new_status`, enforcing the lifecycle unless `force`
        (admins can force reassign/resolve/close any ticket)."""
        if not force and new_status not in ALLOWED_TRANSITIONS.get(self.status, set()):
            raise ValidationError(
                f"Cannot transition ticket from {self.status} to {new_status}."
            )
        self.status = new_status
        self.save(update_fields=["status", "updated_at"])


def attachment_path(instance, filename):
    return f"tickets/{instance.ticket_id}/{uuid4().hex}"


class TicketAttachment(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="attachments")
    file = models.FileField(upload_to=attachment_path)
    name = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
