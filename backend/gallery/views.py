import os

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import GalleryImageTitle


REMOTE_GALLERY = {
    1: [
        ('madrasa3.jpg', 'মাদ্রাসা ৩'), ('madrasa9.jpg', 'মাদ্রাসা ৯'),
        ('madrasa88.jpg', 'মাদ্রাসা ৮৮'), ('madrasa444.jpg', 'মাদ্রাসা ৪৪৪'),
        ('madrasa99.jpg', 'মাদ্রাসা ৯৯'), ('madrada5.jpg', 'মাদ্রাসা ৫'),
    ],
    7: [
        ('dji_0285.jpg', 'ড্রোন দৃশ্য ১'), ('dji_0287.jpg', 'ড্রোন দৃশ্য ৩'),
        ('dji_0288.jpg', 'ড্রোন দৃশ্য ৪'), ('dji_0289.jpg', 'ড্রোন দৃশ্য ৫'),
        ('dji_0297.jpg', 'ড্রোন দৃশ্য ৭'), ('dji_0298.jpg', 'ড্রোন দৃশ্য ৮'),
        ('dji_0299.jpg', 'ড্রোন দৃশ্য ৯'), ('dji_0300.jpg', 'ড্রোন দৃশ্য ১০'),
        ('dji_0301.jpg', 'ড্রোন দৃশ্য ১১'), ('dji_0302.jpg', 'ড্রোন দৃশ্য ১২'),
        ('dji_0304.jpg', 'ড্রোন দৃশ্য ১৪'), ('dji_0305.jpg', 'ড্রোন দৃশ্য ১৫'),
        ('dji_0307.jpg', 'ড্রোন দৃশ্য ১৬'), ('dji_0309.jpg', 'ড্রোন দৃশ্য ১৮'),
        ('dji_0313.jpg', 'ড্রোন দৃশ্য ২০'), ('dji_0314.jpg', 'ড্রোন দৃশ্য ২১'),
        ('dji_0315.jpg', 'ড্রোন দৃশ্য ২২'), ('dji_0316.jpg', 'ড্রোন দৃশ্য ২৩'),
        ('dji_0317.jpg', 'ড্রোন দৃশ্য ২৪'), ('dji_0351.jpg', 'ড্রোন দৃশ্য ২৮'),
        ('dji_0352.jpg', 'ড্রোন দৃশ্য ২৯'), ('dji_0353.jpg', 'ড্রোন দৃশ্য ৩০'),
    ],
    8: [
        *((f'jamia_album_{i:02d}.jpg', f'ক্যাম্পাস স্মৃতি {i}') for i in range(1, 52)
          if i not in {2, 6, 10, 17, 24, 31, 38, 43, 47, 50}),
    ],
}


class GalleryRemoteManifestView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        base = os.getenv('MINIO_PUBLIC_URL', '').rstrip('/')
        items = []
        for category_id, files in REMOTE_GALLERY.items():
            for filename, name in files:
                path = f'gallery/{filename}'
                url = f'{base}/{path}' if base else request.build_absolute_uri(f'/media/{path}')
                managed = GalleryImageTitle.objects.filter(image_key=filename, is_active=True).first()
                items.append({'category_id': category_id, 'name': name, 'title': managed.title if managed else '', 'image_key': filename, 'file': url, 'thumb': url})
        titles = list(GalleryImageTitle.objects.filter(is_active=True).values('image_key', 'title', 'category_id'))
        return Response({'images': items, 'titles': titles})


class GalleryImageTitleView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        image_key = str(request.data.get('image_key', '')).strip()
        title = str(request.data.get('title', '')).strip()
        if not image_key or not title:
            return Response({'detail': 'ছবি ও title প্রয়োজন।'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            category_id = int(request.data.get('category_id', 6))
        except (TypeError, ValueError):
            category_id = 6
        item, _ = GalleryImageTitle.objects.update_or_create(
            image_key=image_key,
            defaults={'title': title, 'category_id': category_id, 'created_by': request.user if request.user.is_authenticated else None, 'is_active': True},
        )
        return Response({'image_key': item.image_key, 'title': item.title, 'category_id': item.category_id}, status=status.HTTP_200_OK)
