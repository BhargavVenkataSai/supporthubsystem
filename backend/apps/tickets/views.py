from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Case, Count, IntegerField, Q, Value, When
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response

from apps.users.models import Role, User

from .filters import TicketFilter
from .models import Priority, Ticket
from .notifications import notify_ticket
from .permissions import IsOwnerAgentOrAdmin
from .serializers import (
    AttachmentUploadSerializer,
    TicketAttachmentSerializer,
    TicketAssignSerializer,
    TicketCreateSerializer,
    TicketSerializer,
    TicketStatusUpdateSerializer,
)


class TicketOrderingFilter(OrderingFilter):
    def get_ordering(self, request, queryset, view):
        ordering = super().get_ordering(request, queryset, view)
        fields = ordering or ("-created_at",)
        return [
            field.replace("priority", "priority_rank") if field.lstrip("-") == "priority" else field
            for field in fields
        ] + ["id"]


class TicketViewSet(viewsets.ModelViewSet):
    """
    /api/tickets/            GET (list, scoped by role) / POST (create)
    /api/tickets/<id>/       GET / PATCH / DELETE
    /api/tickets/<id>/status/     POST  - move through the lifecycle
    /api/tickets/<id>/assign/     POST  - assign/reassign an agent (agent/admin)
    /api/tickets/stats/            GET  - admin dashboard system statistics

    Search & filter (Good-to-Have): ?search=<text> matches subject/description;
    ?status=&priority=&assignee= filter; pagination is on by default (PAGE_SIZE=10).
    """

    queryset = Ticket.objects.select_related("owner", "assignee").annotate(
        comment_total=Count("comments"),
        priority_rank=Case(
            *(When(priority=priority, then=Value(rank)) for rank, priority in enumerate(Priority.values)),
            output_field=IntegerField(),
        ),
    )
    permission_classes = [permissions.IsAuthenticated, IsOwnerAgentOrAdmin]
    filterset_class = TicketFilter
    filter_backends = [DjangoFilterBackend, SearchFilter, TicketOrderingFilter]
    search_fields = ["subject", "description", "status", "priority", "owner__username", "assignee__username"]
    ordering_fields = ["created_at", "updated_at", "priority", "status"]

    def get_serializer_class(self):
        if self.action == "create":
            return TicketCreateSerializer
        return TicketSerializer

    def get_queryset(self):
        user = self.request.user
        qs = super().get_queryset()
        # Regular users only see their own tickets; agents see tickets
        # assigned to them; admins see everything across the system.
        if user.role == Role.ADMIN:
            return qs
        if user.role == Role.SUPPORT_AGENT:
            return qs.filter(Q(assignee=user) | Q(owner=user))
        return qs.filter(owner=user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        return Response(TicketSerializer(instance).data)

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        ticket = serializer.instance
        return Response(TicketSerializer(ticket).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="status")
    def status_change(self, request, pk=None):
        """POST /api/tickets/<id>/status/ {"status": "IN_PROGRESS"}"""
        ticket = self.get_object()
        serializer = TicketStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        new_status = serializer.validated_data["status"]
        force = request.user.role == Role.ADMIN
        try:
            ticket.transition_to(new_status, force=force)
        except ValidationError as exc:
            return Response({"detail": exc.messages[0]}, status=status.HTTP_400_BAD_REQUEST)
        notify_ticket(ticket, request.user, f"Status changed to {ticket.get_status_display()}.")
        return Response(TicketSerializer(ticket).data)

    @action(detail=True, methods=["post"], url_path="assign")
    def assign(self, request, pk=None):
        """POST /api/tickets/<id>/assign/ {"assignee_id": 3} — agents/admins only."""
        ticket = self.get_object()
        if request.user.role not in (Role.SUPPORT_AGENT, Role.ADMIN):
            return Response({"detail": "Only agents or admins can assign tickets."}, status=403)
        serializer = TicketAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignee_id = serializer.validated_data["assignee_id"]
        if assignee_id is None:
            ticket.assignee = None
        else:
            ticket.assignee = get_object_or_404(User, pk=assignee_id, role=Role.SUPPORT_AGENT, is_active=True)
        ticket.save(update_fields=["assignee", "updated_at"])
        notify_ticket(ticket, request.user, "Assignment updated.")
        return Response(TicketSerializer(ticket).data)

    @action(detail=True, methods=["get", "post"])
    def attachments(self, request, pk=None):
        ticket = self.get_object()
        if request.method == "GET":
            return Response(TicketAttachmentSerializer(ticket.attachments.all(), many=True).data)
        serializer = AttachmentUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        attachment = serializer.save(ticket=ticket)
        notify_ticket(ticket, request.user, "An attachment was added.")
        return Response(TicketAttachmentSerializer(attachment).data, status=201)

    @action(detail=True, methods=["get"], url_path=r"attachments/(?P<attachment_id>[0-9]+)")
    def download_attachment(self, request, pk=None, attachment_id=None):
        attachment = get_object_or_404(self.get_object().attachments, pk=attachment_id)
        try:
            file = attachment.file.open("rb")
        except FileNotFoundError:
            raise Http404 from None
        response = FileResponse(file, as_attachment=True, filename=attachment.name,
                                content_type="application/octet-stream")
        response["Cache-Control"] = "private, no-store"
        return response

    @action(detail=False, methods=["get"])
    def stats(self, request):
        """Admin Panel: 'Dashboard with system statistics'."""
        if request.user.role != Role.ADMIN:
            return Response({"detail": "Admins only."}, status=403)
        qs = Ticket.objects.all()
        by_status = {row["status"]: row["n"] for row in qs.values("status").annotate(n=Count("id"))}
        by_priority = {row["priority"]: row["n"] for row in qs.values("priority").annotate(n=Count("id"))}
        return Response({
            "total_tickets": qs.count(),
            "total_users": User.objects.filter(role=Role.USER).count(),
            "total_agents": User.objects.filter(role=Role.SUPPORT_AGENT).count(),
            "by_status": by_status,
            "by_priority": by_priority,
        })
