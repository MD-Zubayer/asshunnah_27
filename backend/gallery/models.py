from django.conf import settings
from django.db import models


class GalleryImageTitle(models.Model):
    image_key = models.CharField(max_length=255, unique=True)
    title = models.CharField(max_length=255)
    category_id = models.PositiveIntegerField(default=6)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['category_id', 'image_key']

