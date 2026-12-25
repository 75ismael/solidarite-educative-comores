from django.urls import path

from .views import ActiveAnnouncementPopupListView

urlpatterns = [
    path('popups/active/', ActiveAnnouncementPopupListView.as_view(), name='active_announcement_popups'),
]
