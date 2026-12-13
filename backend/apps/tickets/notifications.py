import logging

from django.core.mail import send_mail
from django.db import transaction

logger = logging.getLogger(__name__)


def notify_ticket(ticket, actor, event):
    recipients = {
        user.email for user in (ticket.owner, ticket.assignee)
        if user and user.id != actor.id and user.is_active and user.email
    }
    if not recipients:
        return

    def deliver():
        for address in sorted(recipients):
            try:
                send_mail(
                    f"Ticket #{ticket.id}",
                    f"{event}\n\nTicket #{ticket.id}: {ticket.subject}",
                    None,
                    [address],
                )
            except Exception:
                logger.exception("Ticket %s notification failed", ticket.id)

    transaction.on_commit(deliver, robust=True)
