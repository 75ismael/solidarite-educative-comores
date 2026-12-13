from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('pedagogy', '0004_seed_default_subjects'),
    ]

    operations = [
        migrations.RenameField(
            model_name='student',
            old_name='last_name_initial',
            new_name='last_name',
        ),
        migrations.AlterField(
            model_name='student',
            name='last_name',
            field=models.CharField(max_length=100, verbose_name="Nom de l'élève"),
        ),
        migrations.AlterField(
            model_name='student',
            name='anonymous_code',
            field=models.CharField(editable=False, max_length=30, unique=True, verbose_name='Identifiant élève'),
        ),
    ]
