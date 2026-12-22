from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('cms', '0013_boardmember_country_boardmember_governance_level_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='partner',
            name='logo',
            field=models.ImageField(
                blank=True,
                help_text='Importez directement le logo (PNG, JPG, WebP ou SVG) ou renseignez une URL ci-dessous.',
                null=True,
                upload_to='partners/',
                verbose_name='Logo (fichier image)',
            ),
        ),
    ]
