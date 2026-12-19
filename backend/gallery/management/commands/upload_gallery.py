import os
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from minio import Minio
from minio.error import S3Error

from gallery.views import REMOTE_GALLERY


class Command(BaseCommand):
    help = 'Upload remote photo-gallery images to the configured MinIO bucket.'

    def add_arguments(self, parser):
        parser.add_argument('--source-dir', default=None)

    def handle(self, *args, **options):
        source = Path(options['source_dir']) if options['source_dir'] else (
            settings.BASE_DIR.parent / 'android/assunnah_27/assets/expo.icon/Assets/images'
        )
        if not source.is_dir():
            raise CommandError(f'Gallery source directory not found: {source}')

        client = Minio(
            os.getenv('MINIO_ENDPOINT', 'minio:9000'),
            access_key=os.getenv('MINIO_ACCESS_KEY', ''),
            secret_key=os.getenv('MINIO_SECRET_KEY', ''),
            secure=False,
        )
        bucket = os.getenv('MINIO_BUCKET', 'media')
        uploaded = 0
        for files in REMOTE_GALLERY.values():
            for filename, _ in files:
                path = source / filename
                if not path.is_file():
                    raise CommandError(f'Missing gallery image: {path}')
                client.fput_object(bucket, f'gallery/{filename}', str(path), content_type='image/jpeg')
                uploaded += 1
        self.stdout.write(self.style.SUCCESS(f'Uploaded {uploaded} gallery images to MinIO bucket {bucket}.'))
