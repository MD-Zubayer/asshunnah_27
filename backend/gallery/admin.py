from django.contrib import admin

from .models import GalleryImageTitle


@admin.register(GalleryImageTitle)
class GalleryImageTitleAdmin(admin.ModelAdmin):
    list_display = ('image_key', 'title', 'category_id', 'is_active', 'created_by', 'updated_at')
    list_filter = ('category_id', 'is_active')
    search_fields = ('image_key', 'title')

