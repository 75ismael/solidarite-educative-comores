from django.db import migrations
from django.db.models import Q


def sync_legacy_registration_status(apps, schema_editor):
    """
    Met à jour `registration_status = 'VALIDATED'` uniquement pour les élèves existants
    qui ont déjà une demande validée/appairée ou un binôme existant.
    Utilise des sous-requêtes SQL (idempotent et sans limite de paramètres IN sur PostgreSQL).
    Ne touche jamais à `origin_city` ni `origin_verified` pour éviter toute attribution automatique.
    """
    Student = apps.get_model('pedagogy', 'Student')
    SupportRequest = apps.get_model('pedagogy', 'SupportRequest')
    Pairing = apps.get_model('matching', 'Pairing')

    validated_req_students = SupportRequest.objects.filter(
        status__in=['VALIDATED', 'IN_MATCHING', 'MATCHED', 'REASSIGNMENT_REQUESTED', 'CLOSED']
    ).values('student_id')
    paired_students = Pairing.objects.values('student_id')

    Student.objects.filter(
        Q(id__in=validated_req_students) | Q(id__in=paired_students),
        registration_status='PENDING',
    ).update(registration_status='VALIDATED')


def reverse_legacy_registration_status(apps, schema_editor):
    Student = apps.get_model('pedagogy', 'Student')
    SupportRequest = apps.get_model('pedagogy', 'SupportRequest')
    Pairing = apps.get_model('matching', 'Pairing')

    validated_req_students = SupportRequest.objects.filter(
        status__in=['VALIDATED', 'IN_MATCHING', 'MATCHED', 'REASSIGNMENT_REQUESTED', 'CLOSED']
    ).values('student_id')
    paired_students = Pairing.objects.values('student_id')

    Student.objects.filter(
        Q(id__in=validated_req_students) | Q(id__in=paired_students),
        validated_by__isnull=True,
        origin_verified=False,
        registration_status='VALIDATED',
    ).update(registration_status='PENDING')


class Migration(migrations.Migration):

    dependencies = [
        ('pedagogy', '0007_student_current_city_student_origin_city_and_more'),
        ('matching', '0004_pairing_assignment_scope_and_more'),
    ]

    operations = [
        migrations.RunPython(
            sync_legacy_registration_status,
            reverse_code=reverse_legacy_registration_status,
        ),
    ]
