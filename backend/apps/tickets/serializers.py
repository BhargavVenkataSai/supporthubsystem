from rest_framework import serializers

from apps.users.serializers import UserSerializer

from .models import Ticket, TicketAttachment


class TicketAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = TicketAttachment
        fields = ["id", "name", "created_at"]


class AttachmentUploadSerializer(serializers.Serializer):
    file = serializers.FileField(max_length=255)

    def validate_file(self, file):
        if file.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("Choose a file no larger than 10 MB.")
        return file

    def create(self, validated_data):
        file = validated_data["file"]
        return TicketAttachment.objects.create(
            ticket=validated_data["ticket"], file=file, name=file.name
        )


class TicketSerializer(serializers.ModelSerializer):
    owner = UserSerializer(read_only=True)
    assignee = UserSerializer(read_only=True)
    comment_count = serializers.SerializerMethodField()

    def get_comment_count(self, ticket):
        if hasattr(ticket, "comment_total"):
            return ticket.comment_total
        return ticket.comments.count()

    class Meta:
        model = Ticket
        fields = [
            "id", "subject", "description", "priority", "status",
            "owner", "assignee", "comment_count", "created_at", "updated_at",
        ]
        read_only_fields = ["id", "owner", "status", "created_at", "updated_at"]


class TicketCreateSerializer(serializers.ModelSerializer):
    """User dashboard: create a ticket with subject, description, priority."""

    attachment = serializers.FileField(required=False, write_only=True, max_length=255)

    def validate_attachment(self, file):
        return AttachmentUploadSerializer().validate_file(file)

    def create(self, validated_data):
        file = validated_data.pop("attachment", None)
        ticket = super().create(validated_data)
        if file:
            AttachmentUploadSerializer().create({"ticket": ticket, "file": file})
        return ticket

    class Meta:
        model = Ticket
        fields = ["id", "subject", "description", "priority", "attachment"]


class TicketStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=[c[0] for c in Ticket._meta.get_field("status").choices])


class TicketAssignSerializer(serializers.Serializer):
    assignee_id = serializers.IntegerField(allow_null=True)
