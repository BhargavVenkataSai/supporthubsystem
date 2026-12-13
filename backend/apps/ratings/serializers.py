from rest_framework import serializers

from .models import Rating


class RatingSerializer(serializers.ModelSerializer):
    class Meta:
        model = Rating
        fields = ["id", "ticket", "user", "stars", "feedback", "created_at"]
        read_only_fields = ["id", "ticket", "user", "created_at"]
