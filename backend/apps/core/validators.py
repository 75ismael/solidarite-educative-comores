"""
Validateurs partagés pour les fichiers uploadés côté backend.
"""
from __future__ import annotations

import os
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers

ALLOWED_RASTER_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
ALLOWED_RASTER_FORMATS = {'JPEG', 'PNG', 'WEBP'}


def validate_safe_raster_image(value, *, max_size_mb: int = 5, field_label: str = "L'image"):
    """
    Valide qu'un fichier uploadé est une véritable image raster (JPG, PNG, WebP),
    d'une taille <= `max_size_mb` Mo, en bloquant explicitement les SVG et fichiers falsifiés.
    """
    if not value:
        return value

    max_bytes = max_size_mb * 1024 * 1024
    if getattr(value, 'size', 0) > max_bytes:
        raise serializers.ValidationError(
            f'{field_label} ne doit pas dépasser {max_size_mb} Mo.'
        )

    filename = (getattr(value, 'name', '') or '').strip()
    _, ext = os.path.splitext(filename.lower())
    if ext not in ALLOWED_RASTER_EXTENSIONS:
        raise serializers.ValidationError(
            'Format non autorisé : seuls les fichiers PNG, JPG et WebP sont acceptés (SVG refusé).'
        )

    try:
        if hasattr(value, 'seek'):
            value.seek(0)
        with Image.open(value) as img:
            img_format = (img.format or '').upper()
            img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise serializers.ValidationError(
            f"{field_label} est invalide ou corrompu. Importez une image PNG, JPG ou WebP valide."
        )
    finally:
        if hasattr(value, 'seek'):
            try:
                value.seek(0)
            except Exception:
                pass

    if img_format not in ALLOWED_RASTER_FORMATS:
        raise serializers.ValidationError(
            'Format d’image non autorisé : utilisez exclusivement PNG, JPG ou WebP.'
        )

    return value
