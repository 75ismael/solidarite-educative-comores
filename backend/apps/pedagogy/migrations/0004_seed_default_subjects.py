from django.db import migrations


DEFAULT_SUBJECTS = [
    ('Mathématiques', 'Sciences'),
    ('Français', 'Lettres'),
    ('Sciences & SVT', 'Sciences'),
    ('Physique-Chimie', 'Sciences'),
    ('Histoire-Géographie', 'Humanités'),
    ('Anglais', 'Langues'),
    ('Arabe', 'Langues'),
    ('Philosophie', 'Humanités'),
    ('Informatique & Bureautique', 'Compétences numériques'),
]


def seed_subjects(apps, schema_editor):
    Subject = apps.get_model('pedagogy', 'Subject')
    for name, category in DEFAULT_SUBJECTS:
        Subject.objects.get_or_create(
            name=name,
            defaults={'category': category, 'is_active': True},
        )


class Migration(migrations.Migration):

    dependencies = [
        ('pedagogy', '0003_alter_supportrequest_availabilities_and_more'),
    ]

    operations = [
        migrations.RunPython(seed_subjects, migrations.RunPython.noop),
    ]
