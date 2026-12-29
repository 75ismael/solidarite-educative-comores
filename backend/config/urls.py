from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.views.defaults import page_not_found, server_error

admin.site.site_header = "Solidarité Éducative Comores — Administration"
admin.site.site_title = "CMS & Portail Bénévolat"
admin.site.index_title = "Gestion de la plateforme"


def api_or_default_404(request, exception):
    if request.path.startswith('/api/'):
        return JsonResponse(
            {
                'detail': "La ressource demandée est introuvable.",
                'code': 'NOT_FOUND',
                'status': 404,
            },
            status=404,
        )
    return page_not_found(request, exception)


def api_or_default_500(request):
    if request.path.startswith('/api/'):
        return JsonResponse(
            {
                'detail': "Une erreur technique temporaire est survenue sur le serveur. Veuillez réessayer.",
                'code': 'SERVER_ERROR',
                'status': 500,
            },
            status=500,
        )
    return server_error(request)


handler404 = api_or_default_404
handler500 = api_or_default_500

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/core/', include('apps.core.urls')),
    path('api/territories/', include('apps.territories.urls')),
    path('api/auth/', include('apps.accounts.urls')),
    path('api/cms/', include('apps.cms.urls')),
    path('api/pedagogy/', include('apps.pedagogy.urls')),
    path('api/volunteering/', include('apps.volunteering.urls')),
    path('api/matching/', include('apps.matching.urls')),
    path('api/sessions/', include('apps.sessions_track.urls')),
    path('api/safeguarding/', include('apps.safeguarding.urls')),
    path('api/finance/', include('apps.finance.urls')),
    path('api/admin-dashboard/', include('apps.admin_dashboard.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
