from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.tickets.models import Status, Ticket
from apps.users.models import Role

from .models import Rating
from .serializers import RatingSerializer


class TicketRatingView(APIView):
    """
    POST /api/tickets/<ticket_id>/rating/  — ticket owner rates a resolved/closed ticket
    GET  /api/tickets/<ticket_id>/rating/  — view the rating
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, ticket_id):
        ticket = get_object_or_404(Ticket, pk=ticket_id)
        user = request.user
        if user.role != Role.ADMIN and user.id not in (ticket.owner_id, ticket.assignee_id):
            return Response({"detail": "You do not have access to this ticket."}, status=403)
        rating = get_object_or_404(Rating, ticket=ticket)
        return Response(RatingSerializer(rating).data)

    def post(self, request, ticket_id):
        ticket = get_object_or_404(Ticket, pk=ticket_id)
        if ticket.owner_id != request.user.id:
            return Response({"detail": "Only the ticket owner can rate it."}, status=403)
        if ticket.status not in (Status.RESOLVED, Status.CLOSED):
            return Response({"detail": "Only resolved or closed tickets can be rated."}, status=400)

        serializer = RatingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        rating, created = Rating.objects.get_or_create(
            ticket=ticket, defaults={"user": request.user, **serializer.validated_data}
        )
        if not created:
            return Response({"detail": "This ticket already has a rating."}, status=409)
        return Response(RatingSerializer(rating).data, status=status.HTTP_201_CREATED)
