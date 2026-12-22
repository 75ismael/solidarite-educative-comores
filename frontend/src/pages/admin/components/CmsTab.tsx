import React, { useEffect, useRef, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../../api/client';
import {
  CmsArticle,
  CmsBoardMember,
  CmsContact,
  CmsEmailCampaign,
  CmsFaq,
  CmsHeroSlide,
  CmsMetric,
  CmsMilestone,
  CmsPage,
  CmsPartner,
  CmsTestimonial,
} from '../adminTypes';
import { EmailCampaignStudio } from './EmailCampaignStudio';
import { SiteSettings, User } from '../../../types';
import {
  BookOpen,
  Building2,
  Camera,
  Check,
  Edit3,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquareQuote,
  Milestone as MilestoneIcon,
  Plus,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';

type CmsSection =
  | 'site_settings'
  | 'slides'
  | 'board'
  | 'articles'
  | 'pages'
  | 'metrics'
  | 'testimonials'
  | 'faq'
  | 'milestones'
  | 'partners'
  | 'emails'
  | 'contacts';

const SECTION_CONFIG: Record<
  CmsSection,
  { label: string; listEndpoint: string; itemEndpoint: (id: number) => string; creatable: boolean }
> = {
  site_settings: {
    label: 'Contenu du site',
    listEndpoint: '/cms/settings/manage/',
    itemEndpoint: () => '/cms/settings/manage/',
    creatable: false,
  },
  slides: {
    label: 'Diaporama',
    listEndpoint: '/cms/slides/manage/',
    itemEndpoint: (id) => `/cms/slides/manage/${id}/`,
    creatable: true,
  },
  board: {
    label: 'Bureau',
    listEndpoint: '/cms/board/manage/',
    itemEndpoint: (id) => `/cms/board/manage/${id}/`,
    creatable: true,
  },
  articles: {
    label: 'Articles',
    listEndpoint: '/cms/articles/manage/',
    itemEndpoint: (id) => `/cms/articles/manage/${id}/`,
    creatable: true,
  },
  pages: {
    label: 'Pages CMS',
    listEndpoint: '/cms/pages/manage/',
    itemEndpoint: (id) => `/cms/pages/manage/${id}/`,
    creatable: true,
  },
  metrics: {
    label: 'Indicateurs',
    listEndpoint: '/cms/metrics/manage/',
    itemEndpoint: (id) => `/cms/metrics/manage/${id}/`,
    creatable: true,
  },
  testimonials: {
    label: 'Témoignages',
    listEndpoint: '/cms/testimonials/manage/',
    itemEndpoint: (id) => `/cms/testimonials/manage/${id}/`,
    creatable: true,
  },
  faq: {
    label: 'FAQ',
    listEndpoint: '/cms/faq/manage/',
    itemEndpoint: (id) => `/cms/faq/manage/${id}/`,
    creatable: true,
  },
  milestones: {
    label: 'Jalons',
    listEndpoint: '/cms/milestones/manage/',
    itemEndpoint: (id) => `/cms/milestones/manage/${id}/`,
    creatable: true,
  },
  partners: {
    label: 'Partenaires',
    listEndpoint: '/cms/partners/?include_pending=1',
    itemEndpoint: (id) => `/cms/partners/${id}/`,
    creatable: true,
  },
  emails: {
    label: 'E-mails & Campagnes',
    listEndpoint: '/cms/emails/manage/',
    itemEndpoint: (id) => `/cms/emails/manage/${id}/`,
    creatable: false,
  },
  contacts: {
    label: 'Messages Contact',
    listEndpoint: '/cms/contacts/manage/',
    itemEndpoint: (id) => `/cms/contacts/manage/${id}/`,
    creatable: false,
  },
};

const EMPTY_TEMPLATES: Record<Exclude<CmsSection, 'contacts' | 'site_settings' | 'emails'>, Record<string, any>> = {
  articles: {
    title: '',
    slug: '',
    category: 'NEWS',
    excerpt: '',
    content: '',
    image_url: '',
    author_name: 'Équipe JeMentore',
    is_published: true,
  },
  pages: {
    slug: '',
    title: '',
    subtitle: '',
    content: '',
    meta_description: '',
    is_published: true,
  },
  metrics: {
    label: '',
    value: '',
    icon: 'BookOpen',
    image_url: '',
    description: '',
    order: 0,
    is_active: true,
  },
  testimonials: {
    name: '',
    role: '',
    role_type: 'VOLUNTEER',
    quote: '',
    avatar_url: '',
    location: 'Moroni',
    rating: 5,
    is_featured: true,
    is_published: true,
    order: 0,
  },
  faq: {
    question: '',
    answer: '',
    category: 'Général',
    order: 0,
    is_published: true,
  },
  milestones: {
    year: '2026',
    title: '',
    description: '',
    order: 0,
    is_active: true,
  },
  partners: {
    name: '',
    category: 'INSTITUTIONAL',
    description: '',
    website_url: '',
    logo_url: '',
    is_active: true,
    order: 0,
  },
  board: {
    user: null,
    display_name: '',
    position: 'BOARD_MEMBER',
    custom_title: '',
    pole: '',
    mandate_period: '2026–2028',
    photo_url: '',
    bio: '',
    order: 0,
    is_active: true,
  },
  slides: {
    badge: '',
    title: '',
    subtitle: '',
    image_url: '/images/hero-mentoring.jpg',
    tag_left: '',
    tag_right: '',
    order: 0,
    is_active: true,
  },
};

export const CmsTab: React.FC = () => {
  const [section, setSection] = useState<CmsSection>('articles');
  const [loadedSection, setLoadedSection] = useState<CmsSection | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [siteSettingsForm, setSiteSettingsForm] = useState<SiteSettings | null>(null);
  const [registeredUsers, setRegisteredUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [partnerLogoFile, setPartnerLogoFile] = useState<File | null>(null);
  const [partnerLogoPreview, setPartnerLogoPreview] = useState<string>('');
  const [removePartnerLogo, setRemovePartnerLogo] = useState(false);
  const partnerLogoInputRef = useRef<HTMLInputElement>(null);

  const resetPartnerLogoUpload = (item?: Record<string, any> | null) => {
    setPartnerLogoPreview((prev) => {
      if (prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return item ? (item.logo_display || item.logo_url || '').trim() : '';
    });
    setPartnerLogoFile(null);
    setRemovePartnerLogo(false);
    if (partnerLogoInputRef.current) {
      partnerLogoInputRef.current.value = '';
    }
  };

  useEffect(() => {
    return () => {
      if (partnerLogoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(partnerLogoPreview);
      }
    };
  }, [partnerLogoPreview]);

  const selectSection = (next: CmsSection) => {
    if (next === section) return;
    setEditing(null);
    setIsCreating(false);
    resetPartnerLogoUpload(null);
    setFeedback(null);
    setItems([]);
    setLoading(true);
    setSection(next);
  };

  const fetchItems = async (targetSection: CmsSection) => {
    setLoading(true);
    setFeedback(null);
    try {
      if (targetSection === 'site_settings') {
        const res = await apiClient.get<SiteSettings>(SECTION_CONFIG.site_settings.listEndpoint);
        setSiteSettingsForm(res.data);
      } else {
        const res = await apiClient.get(SECTION_CONFIG[targetSection].listEndpoint);
        setItems(extractResults(res.data));
        if (targetSection === 'board') {
          apiClient
            .get('/auth/users/')
            .then((uRes) => setRegisteredUsers(extractResults<User>(uRes.data)))
            .catch(() => {});
        }
      }
      setLoadedSection(targetSection);
    } catch (err) {
      setItems([]);
      setFeedback({ ok: false, text: formatApiError(err, 'Erreur lors du chargement CMS.') });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteSettingsForm) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiClient.patch<SiteSettings>('/cms/settings/manage/', siteSettingsForm);
      setSiteSettingsForm(res.data);
      setFeedback({ ok: true, text: 'Contenu global du site enregistré en base de données.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Erreur lors de la sauvegarde du site.') });
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    setEditing(null);
    setIsCreating(false);
    resetPartnerLogoUpload(null);
    void fetchItems(section);
  }, [section]);

  const handlePartnerLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ ok: false, text: 'Veuillez sélectionner un fichier image valide (PNG, JPG, WebP, SVG).' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ ok: false, text: 'Le logo ne doit pas dépasser 5 Mo.' });
      return;
    }
    if (partnerLogoPreview.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(partnerLogoPreview);
    }
    setPartnerLogoFile(file);
    if (typeof URL.createObjectURL === 'function') {
      setPartnerLogoPreview(URL.createObjectURL(file));
    }
    setRemovePartnerLogo(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFeedback(null);
    try {
      const cfg = SECTION_CONFIG[section];
      const usePartnerFormData =
        section === 'partners' && (partnerLogoFile !== null || removePartnerLogo);

      let payload: any = editing;
      let requestConfig: Record<string, any> | undefined;

      if (usePartnerFormData) {
        const formData = new FormData();
        formData.append('name', editing.name || '');
        formData.append('category', editing.category || 'INSTITUTIONAL');
        formData.append('description', editing.description || '');
        formData.append('website_url', editing.website_url || '');
        formData.append('logo_url', removePartnerLogo ? '' : editing.logo_url || '');
        formData.append('order', String(editing.order ?? 0));
        formData.append('is_active', String(Boolean(editing.is_active)));
        if (partnerLogoFile) {
          formData.append('logo', partnerLogoFile);
        }
        if (removePartnerLogo) {
          formData.append('remove_logo', 'true');
        }
        payload = formData;
        requestConfig = { headers: { 'Content-Type': undefined } };
      }

      if (isCreating) {
        const postUrl = section === 'partners' ? '/cms/partners/' : cfg.listEndpoint;
        await apiClient.post(postUrl, payload, requestConfig);
        setFeedback({ ok: true, text: 'Élément créé avec succès.' });
      } else {
        await apiClient.patch(cfg.itemEndpoint(editing.id), payload, requestConfig);
        setFeedback({ ok: true, text: 'Élément mis à jour.' });
      }
      setEditing(null);
      setIsCreating(false);
      resetPartnerLogoUpload(null);
      await fetchItems(section);
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Erreur lors de la sauvegarde.') });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Supprimer définitivement cet élément ?')) return;
    try {
      await apiClient.delete(SECTION_CONFIG[section].itemEndpoint(id));
      setItems((prev) => prev.filter((item) => item.id !== id));
      setFeedback({ ok: true, text: 'Élément supprimé.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Suppression impossible.') });
    }
  };

  const toggleBool = async (item: any, field: string) => {
    try {
      const res = await apiClient.patch(SECTION_CONFIG[section].itemEndpoint(item.id), {
        [field]: !item[field],
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.data : it)));
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Mise à jour impossible.') });
    }
  };

  const sectionIcons: Record<CmsSection, React.ReactNode> = {
    site_settings: <Globe className="w-3.5 h-3.5" />,
    slides: <ImageIcon className="w-3.5 h-3.5" />,
    board: <Users className="w-3.5 h-3.5" />,
    articles: <BookOpen className="w-3.5 h-3.5" />,
    pages: <Layers className="w-3.5 h-3.5" />,
    metrics: <TrendingUp className="w-3.5 h-3.5" />,
    testimonials: <MessageSquareQuote className="w-3.5 h-3.5" />,
    faq: <HelpCircle className="w-3.5 h-3.5" />,
    milestones: <MilestoneIcon className="w-3.5 h-3.5" />,
    partners: <Building2 className="w-3.5 h-3.5" />,
    emails: <Mail className="w-3.5 h-3.5" />,
    contacts: <Mail className="w-3.5 h-3.5" />,
  };

  const renderFormFields = () => {
    if (!editing) return null;
    const inputCls = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]';
    const labelCls = 'block text-xs font-bold text-slate-600 mb-1';

    switch (section) {
      case 'articles':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Titre *</label>
              <input className={inputCls} required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Catégorie</label>
              <select className={inputCls} value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                <option value="NEWS">Actualité du projet</option>
                <option value="PEDAGOGY">Pédagogie &amp; Méthodes</option>
                <option value="COMMUNITY">Vie associative &amp; Témoignages</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Auteur</label>
              <input className={inputCls} value={editing.author_name} onChange={(e) => setEditing({ ...editing, author_name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Image URL</label>
              <input className={inputCls} value={editing.image_url} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Extrait *</label>
              <textarea rows={2} required className={inputCls} value={editing.excerpt} onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Contenu complet *</label>
              <textarea rows={5} required className={inputCls} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_published)} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} />
              Publié sur le site
            </label>
          </div>
        );

      case 'pages':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Slug *</label>
              <input className={inputCls} required value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Titre *</label>
              <input className={inputCls} required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Sous-titre</label>
              <input className={inputCls} value={editing.subtitle} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Contenu</label>
              <textarea rows={5} className={inputCls} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_published)} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} />
              Page publiée
            </label>
          </div>
        );

      case 'metrics':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Intitulé *</label>
              <input className={inputCls} required value={editing.label} onChange={(e) => setEditing({ ...editing, label: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Valeur *</label>
              <input className={inputCls} required value={editing.value} onChange={(e) => setEditing({ ...editing, value: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Icône</label>
              <select className={inputCls} value={editing.icon || 'BookOpen'} onChange={(e) => setEditing({ ...editing, icon: e.target.value })}>
                <option value="Users">Utilisateurs (Users)</option>
                <option value="Heart">Cœur (Heart)</option>
                <option value="BookOpen">Livre (BookOpen)</option>
                <option value="Award">Trophée (Award)</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Image illustrative (URL ou /images/...)</label>
              <input className={inputCls} placeholder="/images/hero-mentoring.jpg" value={editing.image_url || ''} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Ordre</label>
              <input type="number" className={inputCls} value={editing.order} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) || 0 })} />
            </div>
            <div className="md:col-span-3">
              <label className={labelCls}>Description</label>
              <input className={inputCls} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Actif
            </label>
          </div>
        );

      case 'testimonials':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nom *</label>
              <input className={inputCls} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Statut affiché *</label>
              <input className={inputCls} required value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Type</label>
              <select className={inputCls} value={editing.role_type} onChange={(e) => setEditing({ ...editing, role_type: e.target.value })}>
                <option value="VOLUNTEER">Bénévole</option>
                <option value="STUDENT">Élève</option>
                <option value="PARENT">Parent</option>
                <option value="COORDINATOR">Équipe</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Localité</label>
              <input className={inputCls} value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>URL photo / avatar</label>
              <input className={inputCls} value={editing.avatar_url || ''} onChange={(e) => setEditing({ ...editing, avatar_url: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Note (1 à 5)</label>
              <input type="number" min={1} max={5} className={inputCls} value={editing.rating ?? 5} onChange={(e) => setEditing({ ...editing, rating: Number(e.target.value) || 5 })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Témoignage *</label>
              <textarea rows={3} required className={inputCls} value={editing.quote} onChange={(e) => setEditing({ ...editing, quote: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_published)} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} />
              Publié
            </label>
          </div>
        );

      case 'faq':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Question *</label>
              <input className={inputCls} required value={editing.question} onChange={(e) => setEditing({ ...editing, question: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Catégorie</label>
              <input className={inputCls} value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Réponse *</label>
              <textarea rows={4} required className={inputCls} value={editing.answer} onChange={(e) => setEditing({ ...editing, answer: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_published)} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} />
              Publié
            </label>
          </div>
        );

      case 'milestones':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Année *</label>
              <input className={inputCls} required value={editing.year} onChange={(e) => setEditing({ ...editing, year: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Titre *</label>
              <input className={inputCls} required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div className="md:col-span-3">
              <label className={labelCls}>Description *</label>
              <textarea rows={3} required className={inputCls} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Actif
            </label>
          </div>
        );

      case 'partners':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Nom (conservé en base) *</label>
              <input className={inputCls} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Catégorie</label>
              <select className={inputCls} value={editing.category || 'INSTITUTIONAL'} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                <option value="INSTITUTIONAL">Partenaire Institutionnel</option>
                <option value="EDUCATION">Éducation &amp; Université</option>
                <option value="ASSOCIATION">Association &amp; Collectif</option>
                <option value="CORPORATE">Mécénat &amp; Entreprise</option>
                <option value="TECH">Connectivité &amp; Numérique</option>
              </select>
            </div>

            {/* Téléversement du logo partenaire + aperçu */}
            <div className="md:col-span-2 p-3.5 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-28 h-16 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center p-2 shrink-0 overflow-hidden">
                {partnerLogoPreview ? (
                  <img
                    src={partnerLogoPreview}
                    alt={editing.name || 'Aperçu logo'}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <ImageIcon className="w-6 h-6 text-slate-300" />
                )}
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={partnerLogoInputRef}
                    id="cms-partner-logo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handlePartnerLogoFileChange}
                    className="hidden"
                  />
                  <label
                    htmlFor="cms-partner-logo-upload"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Téléverser un logo</span>
                  </label>
                  {(partnerLogoPreview || editing.logo_url) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (partnerLogoPreview.startsWith('blob:')) {
                          URL.revokeObjectURL(partnerLogoPreview);
                        }
                        setPartnerLogoFile(null);
                        setPartnerLogoPreview('');
                        setRemovePartnerLogo(true);
                        setEditing({ ...editing, logo_url: '' });
                        if (partnerLogoInputRef.current) partnerLogoInputRef.current.value = '';
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Supprimer le logo</span>
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    Ou URL du logo (optionnel si fichier importé)
                  </label>
                  <input
                    className={inputCls}
                    placeholder="https://... ou /images/..."
                    value={editing.logo_url || ''}
                    onChange={(e) => {
                      const nextUrl = e.target.value;
                      setEditing({ ...editing, logo_url: nextUrl });
                      setRemovePartnerLogo(false);
                      if (!partnerLogoFile) {
                        setPartnerLogoPreview(nextUrl.trim());
                      }
                    }}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className={labelCls}>Site web (référence interne uniquement)</label>
              <input className={inputCls} value={editing.website_url} onChange={(e) => setEditing({ ...editing, website_url: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Ordre d&apos;affichage</label>
              <input type="number" className={inputCls} value={editing.order ?? 0} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) || 0 })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Description</label>
              <textarea rows={2} className={inputCls} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Validé &amp; affiché sur le site
            </label>
          </div>
        );

      case 'board':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Membre inscrit associé (recommandé)</label>
              <select
                className={inputCls}
                value={editing.user || ''}
                onChange={(e) => {
                  const uid = e.target.value ? Number(e.target.value) : null;
                  const picked = registeredUsers.find((u) => u.id === uid);
                  const autoName = picked
                    ? `${picked.first_name} ${picked.last_name}`.trim() || picked.username
                    : editing.display_name;
                  setEditing({
                    ...editing,
                    user: uid,
                    display_name: editing.display_name ? editing.display_name : autoName,
                  });
                }}
              >
                <option value="">— Aucun compte lié (saisie manuelle) —</option>
                {registeredUsers
                  .slice()
                  .sort((a, b) => Number(Boolean(b.is_association_member)) - Number(Boolean(a.is_association_member)))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {`${u.first_name} ${u.last_name}`.trim() || u.username} ({u.email})
                      {u.is_association_member ? ' • Membre' : ''}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Nom complet affiché *</label>
              <input className={inputCls} required={!editing.user} value={editing.display_name || ''} onChange={(e) => setEditing({ ...editing, display_name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Fonction statutaire au bureau *</label>
              <select className={inputCls} value={editing.position || 'BOARD_MEMBER'} onChange={(e) => setEditing({ ...editing, position: e.target.value })}>
                <option value="PRESIDENT">Président(e)</option>
                <option value="VICE_PRESIDENT">Vice-président(e)</option>
                <option value="SECRETARY">Secrétaire général(e)</option>
                <option value="DEPUTY_SECRETARY">Secrétaire adjoint(e)</option>
                <option value="TREASURER">Trésorier(ère)</option>
                <option value="DEPUTY_TREASURER">Trésorier(ère) adjoint(e)</option>
                <option value="BOARD_MEMBER">Membre du bureau / Responsable de pôle</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Intitulé personnalisé (optionnel)</label>
              <input className={inputCls} placeholder="Ex: Président fondateur" value={editing.custom_title || ''} onChange={(e) => setEditing({ ...editing, custom_title: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Pôle / Responsabilité</label>
              <input className={inputCls} placeholder="Ex: Finances & Transparence" value={editing.pole || ''} onChange={(e) => setEditing({ ...editing, pole: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Mandat</label>
              <input className={inputCls} placeholder="2026–2028" value={editing.mandate_period || ''} onChange={(e) => setEditing({ ...editing, mandate_period: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Photo portrait (optionnel — reprend la photo de profil si vide)</label>
              <input className={inputCls} placeholder="Laisser vide pour utiliser la photo /profil" value={editing.photo_url || ''} onChange={(e) => setEditing({ ...editing, photo_url: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Ordre d'affichage</label>
              <input type="number" className={inputCls} value={editing.order ?? 0} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) || 0 })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Présentation courte</label>
              <textarea rows={2} className={inputCls} value={editing.bio || ''} onChange={(e) => setEditing({ ...editing, bio: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Affiché publiquement dans le Bureau
            </label>
          </div>
        );

      case 'slides':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Photo (URL ou /images/...) *</label>
              <input className={inputCls} required placeholder="/images/hero-mentoring.jpg" value={editing.image_url || ''} onChange={(e) => setEditing({ ...editing, image_url: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Badge / Sur-titre</label>
              <input className={inputCls} placeholder="Programme Pilote 2026" value={editing.badge || ''} onChange={(e) => setEditing({ ...editing, badge: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Titre principal affiché sur la photo *</label>
              <input className={inputCls} required value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Sous-titre / Texte</label>
              <textarea rows={2} className={inputCls} value={editing.subtitle || ''} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Pastille gauche</label>
              <input className={inputCls} value={editing.tag_left || ''} onChange={(e) => setEditing({ ...editing, tag_left: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Pastille droite</label>
              <input className={inputCls} value={editing.tag_right || ''} onChange={(e) => setEditing({ ...editing, tag_right: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Ordre</label>
              <input type="number" className={inputCls} value={editing.order ?? 0} onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) || 0 })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B] pt-5">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Affichée dans le diaporama
            </label>
          </div>
        );

      default:
        return null;
    }
  };

  const renderItemSummary = (item: any) => {
    switch (section) {
      case 'site_settings':
        return { title: 'Configuration globale', sub: '', flagField: '', flagVal: true };
      case 'slides': {
        const s = item as CmsHeroSlide;
        return {
          title: s.title,
          sub: `${s.image_url}${s.badge ? ` • ${s.badge}` : ''}`,
          flagField: 'is_active',
          flagVal: s.is_active,
        };
      }
      case 'board': {
        const b = item as CmsBoardMember;
        return {
          title: `${b.effective_name || b.display_name} — ${b.effective_title || b.position_display || b.position}`,
          sub: `${b.pole ? `${b.pole} • ` : ''}${b.mandate_period || ''}${b.user_email ? ` (${b.user_email})` : ''}`,
          flagField: 'is_active',
          flagVal: b.is_active,
        };
      }
      case 'articles': {
        const a = item as CmsArticle;
        return { title: a.title, sub: `${a.category_display || a.category} • ${a.author_name}`, flagField: 'is_published', flagVal: a.is_published };
      }
      case 'pages': {
        const p = item as CmsPage;
        return { title: p.title, sub: `/${p.slug}`, flagField: 'is_published', flagVal: p.is_published };
      }
      case 'metrics': {
        const m = item as CmsMetric;
        return { title: `${m.label} : ${m.value}`, sub: m.description || `Ordre #${m.order}`, flagField: 'is_active', flagVal: m.is_active };
      }
      case 'testimonials': {
        const t = item as CmsTestimonial;
        return { title: `${t.name || ''} (${t.role || ''})`, sub: (t.quote || '').slice(0, 90), flagField: 'is_published', flagVal: t.is_published };
      }
      case 'faq': {
        const f = item as CmsFaq;
        return { title: f.question || '', sub: `${f.category || 'Général'} • ${(f.answer || '').slice(0, 75)}`, flagField: 'is_published', flagVal: f.is_published };
      }
      case 'milestones': {
        const ms = item as CmsMilestone;
        return { title: `${ms.year || ''} — ${ms.title || ''}`, sub: (ms.description || '').slice(0, 90), flagField: 'is_active', flagVal: ms.is_active };
      }
      case 'partners': {
        const pt = item as CmsPartner;
        return { title: pt.name || '', sub: pt.category_display || pt.category || '', flagField: 'is_active', flagVal: pt.is_active };
      }
      case 'emails':
        return { title: (item as CmsEmailCampaign).subject || '', sub: '', flagField: '', flagVal: false };
      case 'contacts': {
        const c = item as CmsContact;
        return { title: `${c.subject || ''} — ${c.name || ''} (${c.email || ''})`, sub: (c.message || '').slice(0, 120), flagField: 'is_addressed', flagVal: c.is_addressed };
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {(Object.keys(SECTION_CONFIG) as CmsSection[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => selectSection(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                section === key
                  ? 'bg-[#12355B] text-white'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#12355B]'
              }`}
            >
              {sectionIcons[key]}
              {SECTION_CONFIG[key].label}
            </button>
          ))}
        </div>

        {SECTION_CONFIG[section].creatable && (
          <button
            type="button"
            onClick={() => {
              const template = { ...EMPTY_TEMPLATES[section as Exclude<CmsSection, 'contacts' | 'site_settings' | 'emails'>] };
              setIsCreating(true);
              setEditing(template);
              resetPartnerLogoUpload(null);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#0E7C86] hover:bg-[#0A6B74] text-white transition-colors shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter
          </button>
        )}
      </div>

      {section === 'board' && (
        <div className="p-4 rounded-2xl border border-[#0E7C86]/25 bg-[#F0FAFB] text-xs text-[#12355B] space-y-1.5">
          <div className="font-bold flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0E7C86]" />
            Comment gérer le Bureau de l&apos;association :
          </div>
          <ol className="list-decimal list-inside space-y-0.5 text-slate-700">
            <li>
              Dans l&apos;onglet <strong>Utilisateurs &amp; Rôles</strong>, identifiez les membres adhérents (badge <strong>Membre adhérent</strong>) — ou liez directement un utilisateur ici, son statut adhérent s&apos;activera automatiquement.
            </li>
            <li>
              Cliquez sur <strong>Ajouter</strong>, choisissez le compte inscrit et nommez sa fonction statutaire (Président(e), Secrétaire général(e), Trésorier(ère)…), son pôle et son mandat.
            </li>
            <li>
              Laissez <strong>Photo portrait</strong> vide pour reprendre automatiquement la photo définie par l&apos;utilisateur dans son espace <strong>Mon profil (/profil)</strong>. Les membres actifs s&apos;affichent sur <strong>/a-propos</strong>.
            </li>
          </ol>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            feedback.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {editing && (
        <form onSubmit={handleSave} className="p-5 rounded-2xl border border-[#0E7C86]/30 bg-[#F7FAFC] space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#12355B]">
              {isCreating ? `Nouvel élément (${SECTION_CONFIG[section].label})` : `Modifier (${SECTION_CONFIG[section].label})`}
            </h4>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setIsCreating(false);
                resetPartnerLogoUpload(null);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Annuler
            </button>
          </div>
          {renderFormFields()}
          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold disabled:opacity-60"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {loading || loadedSection !== section ? (
        <div className="py-10 text-center text-xs text-slate-500">Chargement des contenus...</div>
      ) : section === 'emails' ? (
        <EmailCampaignStudio
          campaigns={items as CmsEmailCampaign[]}
          onRefresh={() => fetchItems('emails')}
          onFeedback={setFeedback}
        />
      ) : section === 'site_settings' && siteSettingsForm ? (
        <form onSubmit={handleSaveSiteSettings} className="space-y-6">
          <div className="p-5 rounded-2xl border border-slate-200 bg-[#F7FAFC] space-y-3">
            <h4 className="font-display font-bold text-sm text-[#12355B]">1. Hero de la page d'accueil</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Badge Hero</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.hero_badge} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, hero_badge: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo Hero (URL ou /images/...)</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.hero_image} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, hero_image: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Titre principal Hero</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.hero_title} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, hero_title: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Sous-titre Hero</label>
                <textarea rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.hero_subtitle} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, hero_subtitle: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Pastille gauche</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.hero_tag_left} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, hero_tag_left: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Pastille droite</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.hero_tag_right} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, hero_tag_right: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 bg-[#F7FAFC] space-y-3">
            <h4 className="font-display font-bold text-sm text-[#12355B]">2. Section « C'est quoi JeMentore ? »</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Badge</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.about_badge} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, about_badge: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo illustrative</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.about_image} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, about_image: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Titre</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.about_title} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, about_title: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Explication détaillée (séparer les paragraphes par une ligne vide)</label>
                <textarea rows={4} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.about_content} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, about_content: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Étiquette sur photo</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.about_badge_image} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, about_badge_image: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Légende photo</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.about_caption} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, about_caption: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 bg-[#F7FAFC] space-y-3">
            <h4 className="font-display font-bold text-sm text-[#12355B]">3. Message du directeur</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nom</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.director_name} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, director_name: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Fonction</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.director_role} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, director_role: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo portrait</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.director_photo} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, director_photo: e.target.value })} />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-slate-600 mb-1">Citation mise en avant</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.director_quote} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, director_quote: e.target.value })} />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-slate-600 mb-1">Message complet</label>
                <textarea rows={4} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.director_message} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, director_message: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 bg-[#F7FAFC] space-y-3">
            <h4 className="font-display font-bold text-sm text-[#12355B]">4. Appel à participer, bannières &amp; réseaux sociaux</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Titre appel à participer</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.cta_title} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, cta_title: e.target.value })} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-600 mb-1">Sous-titre appel à participer</label>
                <textarea rows={2} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.cta_subtitle} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, cta_subtitle: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo Communauté (À propos)</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.community_image} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, community_image: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo Réussite (Programmes)</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.success_image} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, success_image: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Lien don externe</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.donation_url} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, donation_url: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Facebook URL</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.facebook_url} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, facebook_url: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Instagram URL</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.instagram_url} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, instagram_url: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">TikTok URL</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.tiktok_url || ''} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, tiktok_url: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">YouTube URL</label>
                <input className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white" value={siteSettingsForm.youtube_url} onChange={(e) => setSiteSettingsForm({ ...siteSettingsForm, youtube_url: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer les contenus du site'}
            </button>
          </div>
        </form>
      ) : items.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">Aucun élément dans cette section.</div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const summary = renderItemSummary(item);
            const partnerThumb = section === 'partners' ? (item.logo_display || item.logo_url || '').trim() : '';
            return (
              <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {section === 'partners' && (
                    <div className="w-12 h-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                      {partnerThumb ? (
                        <img src={partnerThumb} alt={summary.title} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <Building2 className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#12355B] truncate">{summary.title}</div>
                    <div className="text-xs text-slate-500 truncate">{summary.sub}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void toggleBool(item, summary.flagField)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                      summary.flagVal
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    <Check className="w-3 h-3" />
                    {section === 'contacts'
                      ? summary.flagVal
                        ? 'Traité'
                        : 'À traiter'
                      : summary.flagVal
                      ? 'Actif / Publié'
                      : 'Masqué / Brouillon'}
                  </button>

                  {section !== 'contacts' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreating(false);
                        setEditing({ ...item });
                        resetPartnerLogoUpload(item);
                      }}
                      className="p-1.5 rounded-lg text-[#12355B] hover:bg-slate-100"
                      title="Modifier"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
