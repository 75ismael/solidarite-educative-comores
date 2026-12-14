import React, { useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../../api/client';
import {
  CmsArticle,
  CmsContact,
  CmsFaq,
  CmsMetric,
  CmsMilestone,
  CmsPage,
  CmsPartner,
  CmsTestimonial,
} from '../adminTypes';
import {
  BookOpen,
  Building2,
  Check,
  Edit3,
  HelpCircle,
  Layers,
  Mail,
  MessageSquareQuote,
  Milestone as MilestoneIcon,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';

type CmsSection =
  | 'articles'
  | 'pages'
  | 'metrics'
  | 'testimonials'
  | 'faq'
  | 'milestones'
  | 'partners'
  | 'contacts';

const SECTION_CONFIG: Record<
  CmsSection,
  { label: string; listEndpoint: string; itemEndpoint: (id: number) => string; creatable: boolean }
> = {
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
  contacts: {
    label: 'Messages Contact',
    listEndpoint: '/cms/contacts/manage/',
    itemEndpoint: (id) => `/cms/contacts/manage/${id}/`,
    creatable: false,
  },
};

const EMPTY_TEMPLATES: Record<Exclude<CmsSection, 'contacts'>, Record<string, any>> = {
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
};

export const CmsTab: React.FC = () => {
  const [section, setSection] = useState<CmsSection>('articles');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Record<string, any> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchItems = async (targetSection: CmsSection) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await apiClient.get(SECTION_CONFIG[targetSection].listEndpoint);
      setItems(extractResults(res.data));
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Erreur lors du chargement CMS.') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setEditing(null);
    setIsCreating(false);
    void fetchItems(section);
  }, [section]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setFeedback(null);
    try {
      const cfg = SECTION_CONFIG[section];
      if (isCreating) {
        const postUrl = section === 'partners' ? '/cms/partners/' : cfg.listEndpoint;
        await apiClient.post(postUrl, editing);
        setFeedback({ ok: true, text: 'Élément créé avec succès.' });
      } else {
        await apiClient.patch(cfg.itemEndpoint(editing.id), editing);
        setFeedback({ ok: true, text: 'Élément mis à jour.' });
      }
      setEditing(null);
      setIsCreating(false);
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
    articles: <BookOpen className="w-3.5 h-3.5" />,
    pages: <Layers className="w-3.5 h-3.5" />,
    metrics: <TrendingUp className="w-3.5 h-3.5" />,
    testimonials: <MessageSquareQuote className="w-3.5 h-3.5" />,
    faq: <HelpCircle className="w-3.5 h-3.5" />,
    milestones: <MilestoneIcon className="w-3.5 h-3.5" />,
    partners: <Building2 className="w-3.5 h-3.5" />,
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
              <label className={labelCls}>Nom *</label>
              <input className={inputCls} required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Site web</label>
              <input className={inputCls} value={editing.website_url} onChange={(e) => setEditing({ ...editing, website_url: e.target.value })} />
            </div>
            <div className="md:col-span-2">
              <label className={labelCls}>Description</label>
              <textarea rows={3} className={inputCls} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#12355B]">
              <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked })} />
              Validé &amp; affiché sur le site
            </label>
          </div>
        );

      default:
        return null;
    }
  };

  const renderItemSummary = (item: any) => {
    switch (section) {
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
        return { title: `${t.name} (${t.role})`, sub: t.quote.slice(0, 90), flagField: 'is_published', flagVal: t.is_published };
      }
      case 'faq': {
        const f = item as CmsFaq;
        return { title: f.question, sub: `${f.category} • ${f.answer.slice(0, 75)}`, flagField: 'is_published', flagVal: f.is_published };
      }
      case 'milestones': {
        const ms = item as CmsMilestone;
        return { title: `${ms.year} — ${ms.title}`, sub: ms.description.slice(0, 90), flagField: 'is_active', flagVal: ms.is_active };
      }
      case 'partners': {
        const pt = item as CmsPartner;
        return { title: pt.name, sub: pt.category_display || pt.category, flagField: 'is_active', flagVal: pt.is_active };
      }
      case 'contacts': {
        const c = item as CmsContact;
        return { title: `${c.subject} — ${c.name} (${c.email})`, sub: c.message.slice(0, 120), flagField: 'is_addressed', flagVal: c.is_addressed };
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SECTION_CONFIG) as CmsSection[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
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
              setIsCreating(true);
              setEditing({ ...EMPTY_TEMPLATES[section as Exclude<CmsSection, 'contacts'>] });
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#0E7C86] hover:bg-[#0A6B74] text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Ajouter
          </button>
        )}
      </div>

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

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">Chargement des contenus...</div>
      ) : items.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">Aucun élément dans cette section.</div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item) => {
            const summary = renderItemSummary(item);
            return (
              <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#12355B] truncate">{summary.title}</div>
                  <div className="text-xs text-slate-500 truncate">{summary.sub}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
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
