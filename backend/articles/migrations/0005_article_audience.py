from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('articles', '0004_article_background_theme')]

    operations = [
        migrations.AddField(
            model_name='article', name='audience_mode',
            field=models.CharField(
                choices=[
                    ('public', 'Everyone'),
                    ('selected', 'Selected account types'),
                    ('followers', 'Followers'),
                    ('selected_followers', 'Selected account types and followers'),
                    ('private', 'Only me'),
                ], default='public', max_length=20, verbose_name='audience mode'
            ),
        ),
        migrations.AddField(
            model_name='article', name='audience_account_types',
            field=models.JSONField(default=list, blank=True, verbose_name='audience account types'),
        ),
    ]
