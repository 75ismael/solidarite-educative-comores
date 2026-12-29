from django.db import migrations


COMOROS_ISLANDS = [
    ('NGAZIDJA', 'Ngazidja (Grande Comore)'),
    ('NDZUWANI', 'Ndzuwani (Anjouan)'),
    ('MWALI', 'Mwali (Mohéli)'),
]

COMOROS_CITIES = {
    'NGAZIDJA': [
        'Moroni',
        'Mitsamiouli',
        'Mbéni',
        'Foumbouni',
        'Mitsoudjé',
        'Iconi',
        'Itsandra',
        'Koimbani',
        'Dembeni',
        'Nkourani Sima',
        'Oichili',
        'Hahaya',
    ],
    'NDZUWANI': [
        'Mutsamudu',
        'Domoni',
        'Ouani',
        'Sima',
        'Tsembehou',
        'Pomoni',
        'Moya',
        'Bambao Mtsanga',
        'Mrémani',
        'Koni-Djodjo',
    ],
    'MWALI': [
        'Fomboni',
        'Nioumachoua',
        'Hoani',
        'Wanani',
        'Djando',
        'Miringoni',
    ],
}


def _normalize_city(raw_name: str) -> str:
    import re
    import unicodedata

    decomposed = unicodedata.normalize('NFKD', (raw_name or '').strip())
    stripped = ''.join(ch for ch in decomposed if not unicodedata.combining(ch))
    cleaned = re.sub(r'[^a-z0-9\s\'-]', ' ', stripped.lower())
    return ' '.join(cleaned.split())


def seed_geography(apps, schema_editor):
    Island = apps.get_model('territories', 'Island')
    City = apps.get_model('territories', 'City')
    Office = apps.get_model('territories', 'Office')

    island_map = {}
    for code, name in COMOROS_ISLANDS:
        island_obj, _ = Island.objects.get_or_create(
            code=code,
            defaults={'name': name, 'is_active': True},
        )
        island_map[code] = island_obj

        Office.objects.get_or_create(
            office_type='ISLAND',
            island=island_obj,
            defaults={
                'code': f'BUR-{code}',
                'name': f'Bureau insulaire — {name}',
                'city': None,
                'is_active': True,
                'description': f'Bureau insulaire de coordination pour {name}.',
            },
        )

    for code, city_names in COMOROS_CITIES.items():
        island_obj = island_map[code]
        for city_name in city_names:
            norm = _normalize_city(city_name)
            City.objects.get_or_create(
                island=island_obj,
                normalized_name=norm,
                defaults={'name': city_name, 'is_active': True},
            )


def unseed_geography(apps, schema_editor):
    Office = apps.get_model('territories', 'Office')
    City = apps.get_model('territories', 'City')
    Island = apps.get_model('territories', 'Island')

    Office.objects.filter(
        office_type='ISLAND',
        island__code__in=[code for code, _ in COMOROS_ISLANDS],
    ).delete()
    for code, city_names in COMOROS_CITIES.items():
        norms = [_normalize_city(c) for c in city_names]
        City.objects.filter(island__code=code, normalized_name__in=norms).delete()
    Island.objects.filter(code__in=[code for code, _ in COMOROS_ISLANDS]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('territories', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(seed_geography, reverse_code=unseed_geography),
    ]
