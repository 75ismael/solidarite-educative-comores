from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from apps.core.pdf import generate_impact_report_pdf
from apps.core.throttling import WriteOnlyScopedRateThrottle
from .services import build_impact_report_data
from .models import (
    PageContent,
    Article,
    KeyMetric,
    Testimonial,
    FAQItem,
    ContactMessage,
    Partner,
    Milestone,
    SiteStatus,
    SiteSettings,
    BoardMember,
    HeroSlide,
    EmailCampaign,
    AutomatedEmailRule,
)
from .serializers import (
    PageContentSerializer,
    ArticleSerializer,
    KeyMetricSerializer,
    TestimonialSerializer,
    FAQItemSerializer,
    ContactMessageSerializer,
    ContactMessageAdminSerializer,
    PartnerSerializer,
    MilestoneSerializer,
    SiteStatusSerializer,
    SiteSettingsSerializer,
    BoardMemberSerializer,
    HeroSlideSerializer,
    EmailCampaignSerializer,
    AutomatedEmailRuleSerializer,
)
from apps.core.emails import (
    build_cms_campaign_content,
    send_cms_campaign_emails,
    send_contact_message_notification,
    send_maintenance_status_notification,
)

class PageContentView(generics.RetrieveAPIView):
    queryset = PageContent.objects.filter(is_published=True)
    serializer_class = PageContentSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'

class PageContentListView(generics.ListAPIView):
    queryset = PageContent.objects.filter(is_published=True)
    serializer_class = PageContentSerializer
    permission_classes = [permissions.AllowAny]

class IsCmsManager(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
        )


class ArticleListView(generics.ListAPIView):
    queryset = Article.objects.filter(is_published=True)
    serializer_class = ArticleSerializer
    permission_classes = [permissions.AllowAny]


class ArticleDetailView(generics.RetrieveAPIView):
    queryset = Article.objects.filter(is_published=True)
    serializer_class = ArticleSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = 'slug'


class ManageArticleListCreateView(generics.ListCreateAPIView):
    queryset = Article.objects.all()
    serializer_class = ArticleSerializer
    permission_classes = [IsCmsManager]


class ManageArticleDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Article.objects.all()
    serializer_class = ArticleSerializer
    permission_classes = [IsCmsManager]

class KeyMetricListView(generics.ListAPIView):
    queryset = KeyMetric.objects.filter(is_active=True)
    serializer_class = KeyMetricSerializer
    permission_classes = [permissions.AllowAny]

class TestimonialListView(generics.ListCreateAPIView):
    serializer_class = TestimonialSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AnonRateThrottle, UserRateThrottle, WriteOnlyScopedRateThrottle]
    throttle_scope = 'public_submit'

    def get_queryset(self):
        qs = Testimonial.objects.filter(is_published=True)
        role_type = self.request.query_params.get('role_type')
        if role_type:
            qs = qs.filter(role_type=role_type)
        mission_id = self.request.query_params.get('mission') or self.request.query_params.get('mission_id')
        if mission_id:
            mission_testimonials = qs.filter(mission_id=mission_id)
            if mission_testimonials.exists():
                return mission_testimonials.order_by('order', '-created_at')
        # Si aucun témoignage spécifique ou pas de filtre, renvoyer les témoignages en avant et récents
        return qs.order_by('order', '-created_at')

    def perform_create(self, serializer):
        user = self.request.user
        is_mgr = bool(
            user
            and user.is_authenticated
            and (user.role in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff or user.is_superuser)
        )
        if is_mgr:
            serializer.save()
        else:
            # Tout avis public reste en attente de validation avant affichage sur le site.
            serializer.save(is_published=False, is_featured=False)

class FAQItemListView(generics.ListAPIView):
    queryset = FAQItem.objects.filter(is_published=True)
    serializer_class = FAQItemSerializer
    permission_classes = [permissions.AllowAny]

class ContactMessageCreateView(generics.CreateAPIView):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'public_submit'

    def perform_create(self, serializer):
        contact_msg = serializer.save()
        send_contact_message_notification(contact_msg)

class PartnerListView(generics.ListCreateAPIView):
    serializer_class = PartnerSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AnonRateThrottle, UserRateThrottle, WriteOnlyScopedRateThrottle]
    throttle_scope = 'public_submit'

    def get_queryset(self):
        user = self.request.user
        status_filter = self.request.query_params.get('status')
        include_pending = self.request.query_params.get('include_pending')

        # Seuls les administrateurs et coordinateurs peuvent voir les entreprises en attente
        is_admin_user = user.is_authenticated and (getattr(user, 'role', '') in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff)

        if is_admin_user and status_filter == 'pending':
            qs = Partner.objects.filter(is_active=False)
        elif is_admin_user and include_pending in ['1', 'true', 'True']:
            qs = Partner.objects.all()
        else:
            # Pour le public : uniquement les entreprises validées et affichées par l'administrateur
            qs = Partner.objects.filter(is_active=True)

        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)
        return qs.order_by('order', 'name')

    def perform_create(self, serializer):
        user = self.request.user
        # Seul un administrateur connecté peut publier immédiatement une entreprise.
        # Pour toute inscription d'entreprise depuis le site, elle est en attente (is_active=False)
        # jusqu'à ce que l'administrateur la valide et l'affiche.
        is_admin_user = user.is_authenticated and (getattr(user, 'role', '') in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff)
        is_active = serializer.validated_data.get('is_active', True) if is_admin_user else False

        serializer.save(is_active=is_active)

class IsAdminOrReadOnly(permissions.BasePermission):
    """
    Autorise la lecture pour tous, mais réserve l'écriture (PATCH/PUT/DELETE)
    aux administrateurs et coordinateurs.
    """
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user = request.user
        return bool(user and user.is_authenticated and (getattr(user, 'role', '') in ['TECH', 'ADMIN', 'COORDINATOR'] or user.is_staff))

class PartnerDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Partner.objects.all()
    serializer_class = PartnerSerializer
    permission_classes = [IsAdminOrReadOnly]

    def perform_update(self, serializer):
        # Permet à l'administrateur d'activer/désactiver ou modifier
        serializer.save()

class MilestoneListView(generics.ListAPIView):
    queryset = Milestone.objects.filter(is_active=True).order_by('order', 'year')
    serializer_class = MilestoneSerializer
    permission_classes = [permissions.AllowAny]

def _build_impact_report_data() -> dict:
    """Délègue l'agrégation du rapport d'impact à la couche service CMS."""
    return build_impact_report_data()


class ImpactReportView(APIView):
    """
    Rapports d'impact publics (F16, F21) :
    Agrégation consolidée et datée pour les partenaires, donateurs et familles.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(_build_impact_report_data())


class ImpactReportPDFView(APIView):
    """Téléchargement du Rapport Synthétique d'Impact & d'Activité au format PDF."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        data = _build_impact_report_data()
        pdf_bytes = generate_impact_report_pdf(data)
        response = HttpResponse(pdf_bytes, content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="rapport-impact-jementore.pdf"'
        return response


class SiteStatusView(APIView):
    """
    Permet de consulter l'état du site (public) et de basculer le mode maintenance (Admin/Coordinateur).
    """
    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [permissions.IsAuthenticated()]

    def get(self, request):
        status_obj = SiteStatus.get_solo()
        serializer = SiteStatusSerializer(status_obj)
        return Response(serializer.data)

    def patch(self, request):
        user = request.user
        if not (user.is_authenticated and (getattr(user, 'role', '') in ['TECH', 'ADMIN'] or user.is_staff or user.is_superuser)):
            return Response(
                {'detail': "Action réservée exclusivement à l'équipe technique et aux administrateurs."},
                status=status.HTTP_403_FORBIDDEN,
            )
        status_obj = SiteStatus.get_solo()
        raw_notify = request.data.get('notify_users', False)
        notify_users = raw_notify if isinstance(raw_notify, bool) else str(raw_notify).lower() in ('1', 'true', 'yes')
        serializer = SiteStatusSerializer(status_obj, data=request.data, partial=True)
        if serializer.is_valid():
            updated_obj = serializer.save()
            notified_count = 0
            if notify_users:
                notified_count = send_maintenance_status_notification(
                    maintenance_mode=updated_obj.maintenance_mode,
                    message=updated_obj.maintenance_message,
                    estimated_duration=updated_obj.estimated_duration,
                ) or 0
            try:
                from apps.admin_dashboard.services import record_admin_audit
                record_admin_audit(
                    request,
                    action='site.maintenance_toggle',
                    target='SiteStatus',
                    status='OK',
                    details=(
                        f"maintenance_mode={serializer.data.get('maintenance_mode')}, "
                        f"notify_users={notify_users}, notified={notified_count}"
                    ),
                )
            except Exception:
                pass
            payload = dict(serializer.data)
            payload['notified_users_count'] = notified_count
            return Response(payload)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ────────────────────────────────────────────────────────────────────
# Endpoints d'administration complète CMS (A à Z)
# ────────────────────────────────────────────────────────────────────

class _BaseCmsManageList(generics.ListCreateAPIView):
    permission_classes = [IsCmsManager]
    pagination_class = None


class _BaseCmsManageDetail(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsCmsManager]


class ManagePageListCreateView(_BaseCmsManageList):
    queryset = PageContent.objects.all()
    serializer_class = PageContentSerializer


class ManagePageDetailView(_BaseCmsManageDetail):
    queryset = PageContent.objects.all()
    serializer_class = PageContentSerializer


class ManageKeyMetricListCreateView(_BaseCmsManageList):
    queryset = KeyMetric.objects.all().order_by('order', 'id')
    serializer_class = KeyMetricSerializer


class ManageKeyMetricDetailView(_BaseCmsManageDetail):
    queryset = KeyMetric.objects.all()
    serializer_class = KeyMetricSerializer


class ManageTestimonialListCreateView(_BaseCmsManageList):
    queryset = Testimonial.objects.all().order_by('order', '-created_at')
    serializer_class = TestimonialSerializer


class ManageTestimonialDetailView(_BaseCmsManageDetail):
    queryset = Testimonial.objects.all()
    serializer_class = TestimonialSerializer


class ManageFAQListCreateView(_BaseCmsManageList):
    queryset = FAQItem.objects.all().order_by('order', 'id')
    serializer_class = FAQItemSerializer


class ManageFAQDetailView(_BaseCmsManageDetail):
    queryset = FAQItem.objects.all()
    serializer_class = FAQItemSerializer


class ManageContactListView(generics.ListAPIView):
    queryset = ContactMessage.objects.all().order_by('-created_at')
    serializer_class = ContactMessageAdminSerializer
    permission_classes = [IsCmsManager]
    pagination_class = None


class ManageContactDetailView(_BaseCmsManageDetail):
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageAdminSerializer


class ManageMilestoneListCreateView(_BaseCmsManageList):
    queryset = Milestone.objects.all().order_by('order', 'year')
    serializer_class = MilestoneSerializer


class ManageMilestoneDetailView(_BaseCmsManageDetail):
    queryset = Milestone.objects.all()
    serializer_class = MilestoneSerializer


class SiteSettingsView(APIView):
    """Lecture publique des contenus éditoriaux & visuels du site (stockés en base)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        settings_obj = SiteSettings.get_solo()
        return Response(SiteSettingsSerializer(settings_obj).data)


class ManageSiteSettingsView(APIView):
    """Mise à jour CMS complète de la page d'accueil et des paramètres globaux."""

    permission_classes = [IsCmsManager]

    def get(self, request):
        settings_obj = SiteSettings.get_solo()
        return Response(SiteSettingsSerializer(settings_obj).data)

    def put(self, request):
        return self._update(request, partial=False)

    def patch(self, request):
        return self._update(request, partial=True)

    def _update(self, request, partial: bool):
        settings_obj = SiteSettings.get_solo()
        serializer = SiteSettingsSerializer(settings_obj, data=request.data, partial=partial)
        if serializer.is_valid():
            serializer.save()
            try:
                from apps.admin_dashboard.services import record_admin_audit
                record_admin_audit(
                    request,
                    action='cms.settings_update',
                    target='SiteSettings',
                    status='OK',
                    details=', '.join(sorted(request.data.keys()))[:300],
                )
            except Exception:
                pass
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class BoardMemberListView(generics.ListAPIView):
    queryset = BoardMember.objects.filter(is_active=True).select_related('user')
    serializer_class = BoardMemberSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None


class ManageBoardMemberListCreateView(_BaseCmsManageList):
    queryset = BoardMember.objects.all().select_related('user').order_by('order', 'id')
    serializer_class = BoardMemberSerializer


class ManageBoardMemberDetailView(_BaseCmsManageDetail):
    queryset = BoardMember.objects.all().select_related('user')
    serializer_class = BoardMemberSerializer


class HeroSlideListView(generics.ListAPIView):
    queryset = HeroSlide.objects.filter(is_active=True)
    serializer_class = HeroSlideSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None


class ManageHeroSlideListCreateView(_BaseCmsManageList):
    queryset = HeroSlide.objects.all().order_by('order', 'id')
    serializer_class = HeroSlideSerializer


class ManageHeroSlideDetailView(_BaseCmsManageDetail):
    queryset = HeroSlide.objects.all()
    serializer_class = HeroSlideSerializer


class ManageEmailCampaignListCreateView(_BaseCmsManageList):
    queryset = EmailCampaign.objects.all().select_related('last_sent_by').order_by('-updated_at', '-id')
    serializer_class = EmailCampaignSerializer


class ManageEmailCampaignDetailView(_BaseCmsManageDetail):
    queryset = EmailCampaign.objects.all().select_related('last_sent_by')
    serializer_class = EmailCampaignSerializer


class ManageEmailCampaignPreviewView(APIView):
    """Génère l'aperçu HTML & texte exact d'une campagne CMS avant envoi."""

    permission_classes = [IsCmsManager]

    def post(self, request):
        data = request.data or {}
        audience = data.get('audience', EmailCampaign.Audience.ALL_ACTIVE)
        custom_emails = data.get('custom_emails', '')
        recipients = EmailCampaign.resolve_recipients(audience, custom_emails)

        sample_first = (
            recipients[0]['first_name'] if recipients and recipients[0]['first_name'] else (request.user.first_name or 'Amina')
        )
        sample_last = (
            recipients[0]['last_name'] if recipients and recipients[0]['last_name'] else (request.user.last_name or 'Said')
        )
        subject, text, html = build_cms_campaign_content(
            data,
            first_name=sample_first,
            last_name=sample_last,
            for_browser_preview=True,
        )
        return Response({
            'subject': subject,
            'text': text,
            'html': html,
            'estimated_recipients_count': len(recipients),
        })


class ManageEmailCampaignSendView(APIView):
    """Envoie un e-mail de test ou diffuse la campagne CMS au public ciblé."""

    permission_classes = [IsCmsManager]

    def post(self, request, pk):
        campaign = generics.get_object_or_404(EmailCampaign, pk=pk)
        test_email = (request.data.get('test_email') or '').strip().lower()

        campaign_payload = {
            'category': campaign.category,
            'subject': campaign.subject,
            'preheader': campaign.preheader,
            'greeting': campaign.greeting,
            'intro_body': campaign.intro_body,
            'highlight_items': campaign.highlight_items,
            'cta_label': campaign.cta_label,
            'cta_url': campaign.cta_url,
            'outro_body': campaign.outro_body,
            'signature': campaign.signature,
        }

        if test_email:
            if '@' not in test_email:
                return Response(
                    {'detail': "Veuillez saisir une adresse e-mail de test valide."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            sent = send_cms_campaign_emails(
                campaign_payload,
                [{
                    'email': test_email,
                    'first_name': request.user.first_name or 'Équipe',
                    'last_name': request.user.last_name or '',
                }],
                is_test=True,
            )
            return Response({
                'detail': f'E-mail de test envoyé à {test_email}.' if sent else "Impossible d'envoyer l'e-mail de test.",
                'sent_count': sent,
                'is_test': True,
            })

        recipients = EmailCampaign.resolve_recipients(campaign.audience, campaign.custom_emails)
        if not recipients:
            return Response(
                {'detail': 'Aucun destinataire actif trouvé pour ce public cible.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sent_count = send_cms_campaign_emails(campaign_payload, recipients, is_test=False)
        campaign.status = EmailCampaign.Status.SENT
        campaign.sent_at = timezone.now()
        campaign.sent_count = sent_count
        campaign.last_sent_by = request.user
        campaign.save(update_fields=['status', 'sent_at', 'sent_count', 'last_sent_by', 'updated_at'])

        try:
            from apps.admin_dashboard.services import record_admin_audit
            record_admin_audit(
                request,
                action='cms.email_campaign_send',
                target=f'EmailCampaign:{campaign.id}',
                status='OK',
                details=f"category={campaign.category}, audience={campaign.audience}, sent={sent_count}",
            )
        except Exception:
            pass

        return Response({
            'detail': f'Campagne envoyée avec succès à {sent_count} destinataire(s).',
            'sent_count': sent_count,
            'is_test': False,
            'campaign': EmailCampaignSerializer(campaign).data,
        })


class ManageAutomatedEmailRuleListCreateView(_BaseCmsManageList):
    serializer_class = AutomatedEmailRuleSerializer

    def get_queryset(self):
        from .automation import ensure_default_automated_rules

        ensure_default_automated_rules()
        return AutomatedEmailRule.objects.all()


class ManageAutomatedEmailRuleDetailView(_BaseCmsManageDetail):
    queryset = AutomatedEmailRule.objects.all()
    serializer_class = AutomatedEmailRuleSerializer


class ManageAutomatedEmailRunView(APIView):
    """Déclenche manuellement les e-mails automatiques activés (ou en mode simulation)."""

    permission_classes = [IsCmsManager]

    def post(self, request):
        from datetime import date as dt_date
        from .automation import run_automated_emails_for_date

        raw_date = (request.data.get('date') or '').strip()
        target_date = None
        if raw_date:
            try:
                target_date = dt_date.fromisoformat(raw_date)
            except ValueError:
                return Response(
                    {'detail': 'Format de date invalide (attendu AAAA-MM-JJ).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        dry_run = bool(request.data.get('dry_run', False))
        rule_codes = request.data.get('rule_codes')
        if isinstance(rule_codes, str):
            rule_codes = [rule_codes]
        elif not isinstance(rule_codes, list):
            rule_codes = None

        summary = run_automated_emails_for_date(
            target_date=target_date,
            dry_run=dry_run,
            rule_codes=rule_codes,
        )
        return Response(summary)
