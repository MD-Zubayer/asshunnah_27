import os
from django.http import JsonResponse
from django.conf import settings
from django.shortcuts import redirect
from django.urls import path, include
from django.contrib import admin
from minio import Minio
from psycopg import connect
from psycopg.rows import dict_row
from articles.views import article_detail_view
from accounts.views import MinIOMediaView, privacy_policy_view, delete_account_view, terms_of_service_view


def home(request):
    return JsonResponse({'message': 'assunnah backend is running'})


def health(request):
    db_status = {'status': 'failed'}
    minio_status = {'status': 'failed'}

    try:
        with connect(
            dbname=os.getenv('POSTGRES_DB', 'assunnah'),
            user=os.getenv('POSTGRES_USER', 'postgres'),
            password=os.getenv('POSTGRES_PASSWORD', 'postgrespassword'),
            host=os.getenv('POSTGRES_HOST', 'postgres'),
            port=os.getenv('POSTGRES_PORT', '5432'),
            row_factory=dict_row,
        ) as conn:
            with conn.cursor() as cur:
                cur.execute('SELECT 1')
                cur.fetchone()
                db_status = {'status': 'ok'}
    except Exception:
        db_status = {'status': 'failed'}

    try:
        client = Minio(
            os.getenv('MINIO_ENDPOINT', 'minio:9000'),
            access_key=os.getenv('MINIO_ACCESS_KEY', ''),
            secret_key=os.getenv('MINIO_SECRET_KEY', ''),
            secure=False,
        )
        bucket = os.getenv('MINIO_BUCKET', 'media')
        if not client.bucket_exists(bucket):
            client.make_bucket(bucket)
        minio_status = {'status': 'ok'}
    except Exception:
        minio_status = {'status': 'failed'}

    healthy = db_status['status'] == 'ok' and minio_status['status'] == 'ok'
    return JsonResponse(
        {
            'status': 'ok' if healthy else 'failed',
            'database': db_status,
            'minio': minio_status,
        },
        status=200 if healthy else 503,
    )


def get_app(request):
    """Redirect the diary QR code to the currently published app listing."""
    return redirect(settings.PLAY_STORE_URL)


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('accounts.urls')),
    path('api/', include('mosques.urls')),
    path('api/articles/', include('articles.urls')),
    path('api/chat/', include('chat.urls')),
    path('api/quran/', include('quran.urls')),
    path('api/gallery/', include('gallery.urls')),
    path('article/<int:pk>/', article_detail_view, name='article_detail'),
    path('privacy-policy/', privacy_policy_view, name='privacy_policy'),
    path('terms/', terms_of_service_view, name='terms_of_service'),
    path('terms-of-service/', terms_of_service_view, name='terms_of_service_alt'),
    path('delete-account/', delete_account_view, name='delete_account'),
    path('media/<path:object_name>', MinIOMediaView.as_view(), name='minio_media'),
    path('', home, name='home'),
    path('health/', health, name='health'),
    path('get-app/', get_app, name='get_app'),
]
