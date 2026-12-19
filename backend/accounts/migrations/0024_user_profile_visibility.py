from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0023_userroleprofile_bio_userroleprofile_facebook_url_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='profile_visibility',
            field=models.CharField(
                choices=[
                    ('public', 'Everyone'),
                    ('followers', 'Followers only'),
                    ('private', 'Only me'),
                ],
                default='public',
                help_text='Who can view this account profile',
                max_length=20,
                verbose_name='profile visibility',
            ),
        ),
    ]
