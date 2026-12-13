from rest_framework import serializers

from apps.users.serializers import UserSerializer

from .models import Comment


class CommentSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ["id", "ticket", "author", "body", "created_at"]
        read_only_fields = ["id", "ticket", "author", "created_at"]


class CommentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ["id", "body"]
