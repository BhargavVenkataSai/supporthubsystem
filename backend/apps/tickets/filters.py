import django_filters

from .models import Ticket


class TicketFilter(django_filters.FilterSet):
    """Filter tickets by status, priority, or assigned agent (Good-to-Have:
    'Filter tickets by status or assigned agent')."""

    status = django_filters.CharFilter(field_name="status", lookup_expr="iexact")
    priority = django_filters.CharFilter(field_name="priority", lookup_expr="iexact")
    assignee = django_filters.NumberFilter(field_name="assignee__id")

    class Meta:
        model = Ticket
        fields = ["status", "priority", "assignee"]
