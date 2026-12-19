from django.db import migrations, models


def migrate_followers_visibility(apps, schema_editor):
    User = apps.get_model('accounts', 'User')
    User.objects.filter(profile_visibility='followers').update(
        profile_visibility='selected',
        profile_visible_to_followers=True,
    )


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0024_user_profile_visibility'),
    ]

    operations = [
        migrations.AlterField(
            model_name='user',
            name='profile_visibility',
            field=models.CharField(
                choices=[
                    ('public', 'Everyone'),
                    ('selected', 'Selected account types and followers'),
                    ('private', 'Only me'),
                ],
                default='public',
                help_text='Who can view this account profile',
                max_length=20,
                verbose_name='profile visibility',
            ),
        ),
        migrations.AddField(
            model_name='user',
            name='profile_visible_to_types',
            field=models.JSONField(
                blank=True,
                default=list,
                help_text='Account types allowed to view this profile',
                verbose_name='visible to account types',
            ),
        ),
        migrations.AddField(
            model_name='user',
            name='profile_visible_to_followers',
            field=models.BooleanField(
                default=False,
                help_text='Allow existing followers to view this profile',
                verbose_name='visible to followers',
            ),
        ),
        migrations.RunPython(migrate_followers_visibility, migrations.RunPython.noop),
    ]
