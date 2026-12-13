from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("apps.users.urls")),
    path("api/", include("apps.tickets.urls")),
    path("api/", include("apps.comments.urls")),
    path("api/", include("apps.ratings.urls")),
]
