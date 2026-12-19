from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('accounts', '0019_contentreport'),
    ]

    operations = [
        migrations.CreateModel(
            name='AppVersionConfig',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('platform', models.CharField(choices=[('android', 'Android')], default='android', max_length=20, unique=True, verbose_name='platform')),
                ('latest_version', models.CharField(default='1.0.1', max_length=30, verbose_name='latest version')),
                ('latest_version_code', models.PositiveIntegerField(default=2, verbose_name='latest version code')),
                ('minimum_supported_version_code', models.PositiveIntegerField(default=2, verbose_name='minimum supported version code')),
                ('force_update', models.BooleanField(default=False, help_text='Require users below the latest release to update immediately.', verbose_name='force update')),
                ('store_url', models.URLField(blank=True, default='', max_length=500, verbose_name='store URL')),
                ('release_notes_bn', models.TextField(blank=True, default='', verbose_name='release notes (Bangla)')),
                ('release_notes_en', models.TextField(blank=True, default='', verbose_name='release notes (English)')),
                ('updated_at', models.DateTimeField(auto_now=True, verbose_name='updated at')),
            ],
            options={
                'verbose_name': 'app version configuration',
                'verbose_name_plural': 'app version configuration',
            },
        ),
        migrations.RunPython(
            lambda apps, schema_editor: apps.get_model('accounts', 'AppVersionConfig').objects.get_or_create(
                platform='android',
                defaults={
                    'latest_version': '1.0.1',
                    'latest_version_code': 2,
                    'minimum_supported_version_code': 2,
                    'store_url': 'https://play.google.com/store/apps/details?id=com.newsmartagent.assunnah_27',
                },
            ),
            migrations.RunPython.noop,
        ),
    ]
