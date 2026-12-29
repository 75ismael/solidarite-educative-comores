from __future__ import annotations

from rest_framework.exceptions import PermissionDenied

from apps.core.notifications.transports.email import mask_email
from apps.pedagogy.models import SupportRequest
from apps.territories.scoping import get_user_territorial_scope
from apps.volunteering.models import VolunteerProfile


def calculate_match_suggestions(
    support_request_id,
    *,
    scope_mode: str = 'auto',
    requesting_user=None,
):
    """
    Calcule des suggestions de matching pertinentes pour une demande de soutien :
    - Respecte strictement les autorisations territoriales (`same_city`, `same_island`, `all_islands`)
    - Correspondance des matières (+40 pts)
    - Niveau scolaire couvert (+25 pts)
    - Proximité géographique d'origine (+20 pts même ville / +12 pts même île / +10 pts distance)
    - Disponibilité du profil (+15 pts)
    """
    try:
        req = SupportRequest.objects.select_related(
            'student__origin_city__island'
        ).get(id=support_request_id)
    except SupportRequest.DoesNotExist:
        return []

    req_subjects = set(req.subjects.values_list('id', flat=True))
    student = req.student
    student_origin_city = student.origin_city if student.origin_verified else None
    student_origin_island = student_origin_city.island if student_origin_city else None
    student_level = student.school_level

    mode = (scope_mode or 'auto').strip().lower()
    if mode not in ('auto', 'same_city', 'same_island', 'all_islands'):
        mode = 'auto'

    user_scope = get_user_territorial_scope(requesting_user) if requesting_user else None
    if user_scope is not None and not user_scope.is_national:
        if user_scope.level == 'MUNICIPAL':
            if mode in ('same_island', 'all_islands') and not user_scope.can_authorize_cross_territory:
                raise PermissionDenied(
                    "Votre bureau municipal n'est pas autorisé à rechercher des mentors hors de sa ville."
                )
            if mode == 'auto':
                mode = 'same_city'
        elif user_scope.level == 'ISLAND':
            if mode == 'all_islands' and not user_scope.can_authorize_cross_territory:
                raise PermissionDenied(
                    "Votre bureau insulaire n'est pas autorisé à rechercher des mentors sur d'autres îles."
                )
            if mode == 'auto':
                mode = 'same_city' if student_origin_city else 'same_island'

    candidates = VolunteerProfile.objects.filter(
        verification_status=VolunteerProfile.VerificationStatus.VERIFIED,
        is_available_for_new_student=True,
    ).select_related('user', 'origin_city__island').prefetch_related('subjects')

    if mode == 'same_city' and student_origin_city is not None:
        candidates = candidates.filter(origin_city_id=student_origin_city.id, origin_verified=True)
    elif mode == 'same_island' and student_origin_island is not None:
        candidates = candidates.filter(origin_city__island_id=student_origin_island.id, origin_verified=True)

    suggestions = []
    for vol in candidates:
        score = 0
        reasons = []

        vol_subjects = {s.id for s in vol.subjects.all()}
        common_subjects = req_subjects.intersection(vol_subjects)
        if common_subjects:
            score += 40
            reasons.append(f"{len(common_subjects)} matière(s) en commun")
        else:
            continue

        if vol.levels_can_teach in ['TOUS', student_level]:
            score += 25
            reasons.append("Niveau scolaire adapté")
        else:
            score += 5

        vol_origin_city = vol.origin_city if vol.origin_verified else None
        vol_origin_island = vol_origin_city.island if vol_origin_city else None

        assignment_scope = 'UNSPECIFIED'
        is_cross_territory = False

        if student_origin_city and vol_origin_city:
            if vol_origin_city.id == student_origin_city.id:
                score += 20
                reasons.append(f"Même ville d'origine ({vol_origin_city.name})")
                assignment_scope = 'SAME_CITY'
            elif vol_origin_island and student_origin_island and vol_origin_island.id == student_origin_island.id:
                score += 12
                reasons.append(f"Affectation intercommunale ({vol_origin_city.name})")
                assignment_scope = 'INTERCOMMUNAL'
                is_cross_territory = True
            else:
                if req.format_preference == SupportRequest.Format.REMOTE or vol.user.island == 'FRANCE':
                    score += 10
                    reasons.append("Affectation interinsulaire / à distance")
                else:
                    score += 5
                    reasons.append(f"Autre île ({vol_origin_island.name if vol_origin_island else ''})")
                assignment_scope = 'INTERISLAND'
                is_cross_territory = True
        else:
            if vol.user.island == student.island:
                score += 20
                reasons.append(f"Même localisation ({vol.user.get_island_display()})")
            elif req.format_preference == SupportRequest.Format.REMOTE or vol.user.island == 'FRANCE':
                score += 15
                reasons.append("Compatible accompagnement à distance")

        if vol.hours_per_week >= 2:
            score += 15
            reasons.append(f"{vol.hours_per_week}h/semaine disponibles")

        mask_pii = bool(
            user_scope is not None
            and not user_scope.is_national
            and is_cross_territory
        )
        raw_name = vol.user.get_full_name() or vol.user.username
        if mask_pii:
            parts = raw_name.split()
            display_name = f"{parts[0]} {parts[1][0]}." if len(parts) > 1 and parts[1] else raw_name
            display_email = mask_email(vol.user.email)
        else:
            display_name = raw_name
            display_email = vol.user.email

        suggestions.append({
            'volunteer_id': vol.user.id,
            'volunteer_name': display_name,
            'volunteer_email': display_email,
            'island': vol.user.get_island_display(),
            'origin_city_id': vol_origin_city.id if vol_origin_city else None,
            'origin_city_name': vol_origin_city.name if vol_origin_city else '',
            'origin_island_code': vol_origin_island.code if vol_origin_island else '',
            'origin_island_name': vol_origin_island.name if vol_origin_island else '',
            'origin_verified': vol.origin_verified,
            'assignment_scope': assignment_scope,
            'is_cross_territory': is_cross_territory,
            'score': min(score, 100),
            'reasons': reasons,
            'availabilities': vol.availabilities,
            'languages': vol.languages,
            'experience': vol.experience,
        })

    suggestions.sort(key=lambda x: x['score'], reverse=True)
    return suggestions
