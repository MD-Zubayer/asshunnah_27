from django.urls import path

from .views import GalleryImageTitleView, GalleryRemoteManifestView


urlpatterns = [
    path('remote/', GalleryRemoteManifestView.as_view(), name='gallery_remote_manifest'),
    path('titles/', GalleryImageTitleView.as_view(), name='gallery_image_title'),
]
