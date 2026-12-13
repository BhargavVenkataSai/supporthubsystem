from django.urls import path

from .views import TicketRatingView

urlpatterns = [
    path("tickets/<int:ticket_id>/rating/", TicketRatingView.as_view(), name="ticket-rating"),
]
