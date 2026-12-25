from rest_framework import generics, permissions

from .models import AnnouncementPopup
from .serializers import AnnouncementPopupSerializer


class ActiveAnnouncementPopupListView(generics.ListAPIView):
    """Retourne les pop-ups actifs correspondant à l'instant courant et à l'audience de l'utilisateur."""

    serializer_class = AnnouncementPopupSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    def get_queryset(self):
        return AnnouncementPopup.get_active_for_user(getattr(self.request, 'user', None))
