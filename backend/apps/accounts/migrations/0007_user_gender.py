from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0006_user_avatar_user_avatar_url'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='gender',
            field=models.CharField(
                choices=[('UNSPECIFIED', 'Non précisé'), ('FEMALE', 'Femme'), ('MALE', 'Homme')],
                default='UNSPECIFIED',
                max_length=20,
                verbose_name='Genre / Civilité',
            ),
        ),
    ]
