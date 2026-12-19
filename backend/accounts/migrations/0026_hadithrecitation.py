from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0025_user_profile_audience'),
    ]

    operations = [
        migrations.CreateModel(
            name='HadithRecitation',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=255, verbose_name='title')),
                ('kitab', models.CharField(max_length=255, verbose_name='kitab')),
                ('chapter_name', models.CharField(blank=True, max_length=255, verbose_name='chapter/bab')),
                ('chapter_start', models.CharField(blank=True, max_length=100, verbose_name='chapter start')),
                ('chapter_end', models.CharField(blank=True, max_length=100, verbose_name='chapter end')),
                ('hadith_start', models.CharField(blank=True, max_length=100, verbose_name='hadith start')),
                ('hadith_end', models.CharField(blank=True, max_length=100, verbose_name='hadith end')),
                ('ustad', models.CharField(blank=True, max_length=255, verbose_name='ustad')),
                ('qari', models.CharField(blank=True, max_length=255, verbose_name='qari/reciter')),
                ('media_type', models.CharField(choices=[('audio', 'Audio'), ('video', 'Video')], default='audio', max_length=10, verbose_name='media type')),
                ('media_file', models.FileField(upload_to='hadith_recitations/media/', verbose_name='audio/video file')),
                ('thumbnail', models.ImageField(blank=True, null=True, upload_to='hadith_recitations/thumbnails/', verbose_name='thumbnail')),
                ('duration_seconds', models.PositiveIntegerField(blank=True, null=True, verbose_name='duration in seconds')),
                ('description', models.TextField(blank=True, verbose_name='description')),
                ('tags', models.CharField(blank=True, max_length=500, verbose_name='tags')),
                ('is_published', models.BooleanField(default=True, verbose_name='published')),
                ('is_featured', models.BooleanField(default=False, verbose_name='featured on home')),
                ('sort_order', models.PositiveIntegerField(default=0, verbose_name='sort order')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='created at')),
                ('updated_at', models.DateTimeField(auto_now=True, verbose_name='updated at')),
            ],
            options={
                'verbose_name': 'hadith ibarat recording',
                'verbose_name_plural': 'hadith ibarat recordings',
                'ordering': ['sort_order', '-created_at'],
            },
        ),
    ]
