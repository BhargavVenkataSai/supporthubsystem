from django.shortcuts import get_object_or_404
from rest_framework import permissions
from rest_framework.generics import ListCreateAPIView
from rest_framework.response import Response

from apps.tickets.models import Ticket
from apps.tickets.notifications import notify_ticket
from apps.users.models import Role

from .models import Comment
from .serializers import CommentCreateSerializer, CommentSerializer


class TicketCommentListCreateView(ListCreateAPIView):
    """
    GET  /api/tickets/<ticket_id>/comments/   list a ticket's comment thread
    POST /api/tickets/<ticket_id>/comments/   add a comment (owner, assigned agent, or admin)
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_ticket(self):
        ticket = get_object_or_404(Ticket, pk=self.kwargs["ticket_id"])
        user = self.request.user
        allowed = (
            user.role == Role.ADMIN
            or ticket.owner_id == user.id
            or ticket.assignee_id == user.id
        )
        if not allowed:
            self.permission_denied(self.request, message="Not your ticket.")
        return ticket

    def get_serializer_class(self):
        return CommentCreateSerializer if self.request.method == "POST" else CommentSerializer

    def get_queryset(self):
        return Comment.objects.filter(ticket=self.get_ticket()).select_related("author").order_by("created_at", "id")

    def perform_create(self, serializer):
        ticket = self.get_ticket()
        serializer.save(ticket=ticket, author=self.request.user)
        notify_ticket(ticket, self.request.user, "A comment was posted.")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(CommentSerializer(serializer.instance).data, status=201)
