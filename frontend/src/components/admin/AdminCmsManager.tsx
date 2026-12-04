import React, { useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import {
  PlusCircle,
  Power,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  MessageSquareQuote,
  Building2,
  HelpCircle,
  FileCode2,
  BarChart3,
  History,
  Star,
} from 'lucide-react';

type CmsSection = 'testimonials' | 'partners' | 'faq' | 'pages' | 'metrics' | 'milestones';

interface FieldSpec {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'url' | 'email';
  required?: boolean;
  options?: { value: string; label: string }[];
  defaultValue?: any;
}

interface ResourceConfig {
  label: string;
  listEndpoint: string;
  detailBase: string;
  activeField: string;
  titleField: string;
  subtitleFn: (item: any) => string;
  fields: FieldSpec[];
}

const RESOURCES: Record<CmsSection, ResourceConfig> = {
  testimonials: {
    label: 'Témoignage',
    listEndpoint: '/cms/testimonials/manage/',
    detailBase: '/cms/testimonials/manage',
    activeField: 'is_published',
    titleField: 'name',
    subtitleFn: (t) => `${t.role || ''} • ${t.location || 'Comores'} — « ${(t.quote || '').slice(0, 90)}... »`,
    fields: [
      { name: 'name', label: 'Nom / Prénom', type: 'text', required: true },
      { name: 'role', label: 'Statut affiché (ex: Parent à Moroni)', type: 'text', required: true },
      {
        name: 'role_type',
        label: 'Catégorie',
        type: 'select',
        defaultValue: 'VOLUNTEER',
        options: [
          { value: 'VOLUNTEER', label: 'Bénévole / Tuteur' },
          { value: 'STUDENT', label: 'Élève / Étudiant' },
          { value: 'PARENT', label: "Parent d'élève" },
          { value: 'COORDINATOR', label: 'Équipe / Partenaire' },
        ],
      },
      { name: 'location', label: 'Localité', type: 'text', defaultValue: 'Moroni' },
      { name: 'avatar_url', label: 'URL photo / avatar (optionnel)', type: 'url' },
      { name: 'quote', label: 'Témoignage', type: 'textarea', required: true },
      { name: 'order', label: 'Ordre', type: 'number', defaultValue: 0 },
      { name: 'is_featured', label: "Mettre en avant sur l'accueil", type: 'checkbox', defaultValue: true },
      { name: 'is_published', label: 'Publié sur le site', type: 'checkbox', defaultValue: true },
    ],
  },
  partners: {
    label: 'Partenaire',
    listEndpoint: '/cms/partners/?include_pending=1',
    detailBase: '/cms/partners',
    activeField: 'is_active',
    titleField: 'name',
    subtitleFn: (p) => `${p.category_display || p.category} ${p.description ? `• ${p.description}` : ''}`,
    fields: [
      { name: 'name', label: 'Nom du partenaire / Entreprise', type: 'text', required: true },
      {
        name: 'category',
        label: 'Catégorie',
        type: 'select',
        defaultValue: 'CORPORATE',
        options: [
          { value: 'INSTITUTIONAL', label: 'Partenaire Institutionnel' },
          { value: 'EDUCATION', label: 'Éducation & Université' },
          { value: 'ASSOCIATION', label: 'Association & Collectif' },
          { value: 'CORPORATE', label: 'Mécénat & Entreprise' },
          { value: 'TECH', label: 'Connectivité & Numérique' },
        ],
      },
      { name: 'description', label: 'Rôle / Apport', type: 'text' },
      { name: 'website_url', label: 'Site web officiel', type: 'url' },
      { name: 'logo_url', label: 'URL du logo', type: 'url' },
      { name: 'contact_name', label: 'Contact', type: 'text' },
      { name: 'contact_email', label: 'E-mail contact', type: 'email' },
      { name: 'order', label: 'Ordre', type: 'number', defaultValue: 0 },
      { name: 'is_active', label: 'Validé et visible sur le site', type: 'checkbox', defaultValue: true },
    ],
  },
  faq: {
    label: 'Question FAQ',
    listEndpoint: '/cms/faq/manage/',
    detailBase: '/cms/faq/manage',
    activeField: 'is_published',
    titleField: 'question',
    subtitleFn: (f) => `[${f.category || 'Général'}] ${(f.answer || '').slice(0, 110)}`,
    fields: [
      { name: 'question', label: 'Question', type: 'text', required: true },
      { name: 'category', label: 'Catégorie', type: 'text', defaultValue: 'Général', required: true },
      { name: 'answer', label: 'Réponse', type: 'textarea', required: true },
      { name: 'order', label: 'Ordre', type: 'number', defaultValue: 0 },
      { name: 'is_published', label: 'Publié sur le site', type: 'checkbox', defaultValue: true },
    ],
  },
  pages: {
    label: 'Page CMS',
    listEndpoint: '/cms/pages/manage/',
    detailBase: '/cms/pages/manage',
    activeField: 'is_published',
    titleField: 'title',
    subtitleFn: (p) => `Slug : /${p.slug} ${p.subtitle ? `• ${p.subtitle}` : ''}`,
    fields: [
      { name: 'slug', label: 'Identifiant URL (slug)', type: 'text', required: true },
      { name: 'title', label: 'Titre de la page', type: 'text', required: true },
      { name: 'subtitle', label: 'Sous-titre / Accroche', type: 'text' },
      { name: 'meta_description', label: 'Description SEO', type: 'text' },
      { name: 'content', label: 'Contenu principal (Markdown / HTML)', type: 'textarea' },
      { name: 'is_published', label: 'Page publiée', type: 'checkbox', defaultValue: true },
    ],
  },
  metrics: {
    label: 'Indicateur clé',
    listEndpoint: '/cms/metrics/manage/',
    detailBase: '/cms/metrics/manage',
    activeField: 'is_active',
    titleField: 'label',
    subtitleFn: (m) => `Valeur : ${m.value} ${m.description ? `• ${m.description}` : ''}`,
    fields: [
      { name: 'label', label: 'Intitulé', type: 'text', required: true },
      { name: 'value', label: 'Valeur affichée (ex: 120+, 95%)', type: 'text', required: true },
      { name: 'icon', label: "Icône (Users, BookOpen, Heart, Award)", type: 'text', defaultValue: 'BookOpen' },
      { name: 'description', label: 'Explication', type: 'text' },
      { name: 'order', label: 'Ordre', type: 'number', defaultValue: 0 },
      { name: 'is_active', label: 'Actif sur le site', type: 'checkbox', defaultValue: true },
    ],
  },
  milestones: {
    label: 'Jalon historique',
    listEndpoint: '/cms/milestones/manage/',
    detailBase: '/cms/milestones/manage',
    activeField: 'is_active',
    titleField: 'title',
    subtitleFn: (m) => `${m.year} ${m.tag ? `[${m.tag}]` : ''} — ${(m.description || '').slice(0, 100)}`,
    fields: [
      { name: 'year', label: 'Année ou période (ex: 2026)', type: 'text', required: true },
      { name: 'title', label: 'Titre du jalon', type: 'text', required: true },
      { name: 'tag', label: "Badge d'étape", type: 'text' },
      { name: 'description', label: 'Récit', type: 'textarea', required: true },
      { name: 'order', label: 'Ordre chronologique', type: 'number', defaultValue: 0 },
      { name: 'is_active', label: 'Visible sur la frise', type: 'checkbox', defaultValue: true },
    ],
  },
};

const SECTION_TABS: { id: CmsSection; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'testimonials', label: 'Témoignages', icon: MessageSquareQuote },
  { id: 'partners', label: 'Partenaires', icon: Building2 },
  { id: 'faq', label: 'FAQ', icon: HelpCircle },
  { id: 'pages', label: 'Pages CMS', icon: FileCode2 },
  { id: 'metrics', label: 'Indicateurs', icon: BarChart3 },
  { id: 'milestones', label: 'Histoire / Jalons', icon: History },
];

export const AdminCmsManager: React.FC = () => {
  const [section, setSection] = useState<CmsSection>('testimonials');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  const cfg = RESOURCES[section];

  const loadItems = async (target: CmsSection = section) => {
    setLoading(true);
    try {
      const res = await apiClient.get(RESOURCES[target].listEndpoint);
      setItems(extractResults(res.data));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems(section);
  }, [section]);

  const openCreate = () => {
    const initial: Record<string, any> = {};
    cfg.fields.forEach((f) => {
      initial[f.name] = f.defaultValue !== undefined ? f.defaultValue : f.type === 'checkbox' ? false : '';
    });
    setEditingItem(null);
    setFormData(initial);
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    const initial: Record<string, any> = {};
    cfg.fields.forEach((f) => {
      initial[f.name] = item[f.name] ?? (f.type === 'checkbox' ? false : '');
    });
    setEditingItem(item);
    setFormData(initial);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const postUrl = cfg.listEndpoint.split('?')[0];
      if (editingItem) {
        const res = await apiClient.patch(`${cfg.detailBase}/${editingItem.id}/`, formData);
        setItems((prev) => prev.map((it) => (it.id === editingItem.id ? res.data : it)));
      } else {
        const res = await apiClient.post(postUrl, formData);
        setItems((prev) => [res.data, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      alert(formatApiError(err, `Erreur lors de l'enregistrement (${cfg.label}). Vérifiez les champs saisis.`));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: any) => {
    try {
      const nextVal = !Boolean(item[cfg.activeField]);
      const res = await apiClient.patch(`${cfg.detailBase}/${item.id}/`, {
        [cfg.activeField]: nextVal,
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.data : it)));
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors du changement de visibilité.'));
    }
  };

  const handleDelete = async (item: any) => {
    if (!window.confirm(`Supprimer définitivement « ${item[cfg.titleField]} » ?`)) return;
    try {
      await apiClient.delete(`${cfg.detailBase}/${item.id}/`);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors de la suppression.'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {SECTION_TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  section === t.id
                    ? 'bg-[#12355B] text-white shadow'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFB627] hover:bg-[#E09600] text-[#0B223B] font-extrabold text-xs shadow transition-colors cursor-pointer shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          Ajouter ({cfg.label})
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          Chargement ({cfg.label})...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          Aucun élément enregistré dans cette rubrique.
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const isActive = Boolean(item[cfg.activeField]);
            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isActive ? 'border-slate-200' : 'border-amber-200 bg-amber-50/30'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {isActive ? 'Actif sur le site' : 'Masqué / En attente'}
                    </span>
                    {section === 'testimonials' && item.is_featured && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        <Star className="w-3 h-3" /> En avant
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-sm text-[#12355B] truncate">{item[cfg.titleField]}</h4>
                  <p className="text-xs text-slate-600 line-clamp-2">{cfg.subtitleFn(item)}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {isActive ? 'Désactiver' : 'Activer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#12355B] text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Supprimer
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-7 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base sm:text-lg font-extrabold text-[#12355B]">
                {editingItem ? `Modifier (${cfg.label})` : `Nouveau (${cfg.label})`}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              {cfg.fields.map((field) => {
                if (field.type === 'checkbox') {
                  return (
                    <label
                      key={field.name}
                      className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(formData[field.name])}
                        onChange={(e) => setFormData({ ...formData, [field.name]: e.target.checked })}
                        className="rounded border-slate-300 text-[#12355B]"
                      />
                      {field.label}
                    </label>
                  );
                }

                if (field.type === 'select') {
                  return (
                    <div key={field.name}>
                      <label className="block text-xs font-bold text-slate-700 mb-1">{field.label}</label>
                      <select
                        value={formData[field.name] || ''}
                        onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                      >
                        {field.options?.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (field.type === 'textarea') {
                  return (
                    <div key={field.name}>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {field.label} {field.required ? '*' : ''}
                      </label>
                      <textarea
                        rows={4}
                        required={field.required}
                        value={formData[field.name] || ''}
                        onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
                        className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                      />
                    </div>
                  );
                }

                return (
                  <div key={field.name}>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      {field.label} {field.required ? '*' : ''}
                    </label>
                    <input
                      type={field.type}
                      required={field.required}
                      value={formData[field.name] ?? ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          [field.name]: field.type === 'number' ? parseInt(e.target.value, 10) || 0 : e.target.value,
                        })
                      }
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs font-bold shadow transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
