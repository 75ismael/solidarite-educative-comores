import React, { useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import { CmsEmailCampaign, EmailCampaignAudience, EmailCampaignCategory } from '../adminTypes';
import {
  EMAIL_AUDIENCE_OPTIONS,
  EMAIL_CATEGORY_OPTIONS,
  EMAIL_PRESET_TEMPLATES,
  EmailPresetTemplate,
} from './emailCampaignPresets';
import { AutomatedEmailsPanel } from './AutomatedEmailsPanel';
import {
  CheckCircle2,
  Edit3,
  Eye,
  Mail,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';

interface EmailCampaignStudioProps {
  campaigns: CmsEmailCampaign[];
  userEmail?: string;
  onRefresh: () => Promise<void>;
  onFeedback: (fb: { ok: boolean; text: string } | null) => void;
}

const DEFAULT_DRAFT: Partial<CmsEmailCampaign> = {
  category: 'EVENT',
  audience: 'ALL_ACTIVE',
  custom_emails: '',
  subject: '',
  preheader: '',
  greeting: 'Bonjour {prenom},',
  intro_body: '',
  highlight_items: '',
  cta_label: '',
  cta_url: '/dashboard',
  outro_body: '',
  signature: "L'équipe JeMentore (jementore.fr)",
};

export const EmailCampaignStudio: React.FC<EmailCampaignStudioProps> = ({
  campaigns,
  userEmail = '',
  onRefresh,
  onFeedback,
}) => {
  const [editing, setEditing] = useState<Partial<CmsEmailCampaign> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<{
    subject: string;
    html: string;
    estimated_recipients_count: number;
  } | null>(null);
  const [testEmail, setTestEmail] = useState(userEmail);
  const [sendingId, setSendingId] = useState<number | null>(null);

  const openNewDraft = (preset?: EmailPresetTemplate) => {
    onFeedback(null);
    setPreviewData(null);
    setIsCreating(true);
    setEditing(
      preset
        ? {
            category: preset.category,
            audience: preset.audience,
            custom_emails: '',
            subject: preset.subject,
            preheader: preset.preheader,
            greeting: preset.greeting,
            intro_body: preset.intro_body,
            highlight_items: preset.highlight_items,
            cta_label: preset.cta_label,
            cta_url: preset.cta_url,
            outro_body: preset.outro_body,
            signature: preset.signature,
          }
        : { ...DEFAULT_DRAFT }
    );
  };

  const applyPresetToCurrent = (preset: EmailPresetTemplate) => {
    setEditing((prev) => ({
      ...(prev || DEFAULT_DRAFT),
      category: preset.category,
      audience: preset.audience,
      subject: preset.subject,
      preheader: preset.preheader,
      greeting: preset.greeting,
      intro_body: preset.intro_body,
      highlight_items: preset.highlight_items,
      cta_label: preset.cta_label,
      cta_url: preset.cta_url,
      outro_body: preset.outro_body,
      signature: preset.signature,
    }));
    setPreviewData(null);
  };

  const handleSaveDraft = async (e: React.FormEvent): Promise<CmsEmailCampaign | null> => {
    e.preventDefault();
    if (!editing) return null;
    setSaving(true);
    onFeedback(null);
    try {
      let saved: CmsEmailCampaign;
      if (isCreating || !editing.id) {
        const res = await apiClient.post<CmsEmailCampaign>('/cms/emails/manage/', editing);
        saved = res.data;
        onFeedback({ ok: true, text: 'Modèle d’e-mail enregistré dans le CMS.' });
      } else {
        const res = await apiClient.patch<CmsEmailCampaign>(`/cms/emails/manage/${editing.id}/`, editing);
        saved = res.data;
        onFeedback({ ok: true, text: 'Campagne e-mail mise à jour.' });
      }
      setEditing(saved);
      setIsCreating(false);
      await onRefresh();
      return saved;
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, "Impossible d'enregistrer l'e-mail.") });
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async (draft?: Partial<CmsEmailCampaign> | null) => {
    const target = draft || editing;
    if (!target) return;
    setPreviewLoading(true);
    try {
      const res = await apiClient.post('/cms/emails/preview/', target);
      setPreviewData(res.data);
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, "Impossible de générer l'aperçu.") });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSendTest = async (campaignId: number) => {
    const addr = (testEmail || '').trim();
    if (!addr || !addr.includes('@')) {
      onFeedback({ ok: false, text: 'Saisissez une adresse e-mail valide pour recevoir le test.' });
      return;
    }
    setSendingId(campaignId);
    onFeedback(null);
    try {
      const res = await apiClient.post(`/cms/emails/manage/${campaignId}/send/`, {
        test_email: addr,
      });
      onFeedback({ ok: true, text: res.data?.detail || `E-mail de test envoyé à ${addr}.` });
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, "Échec de l'envoi de test.") });
    } finally {
      setSendingId(null);
    }
  };

  const handleSendCampaign = async (campaign: CmsEmailCampaign) => {
    const count = campaign.estimated_recipients_count ?? 0;
    if (
      !window.confirm(
        `Envoyer « ${campaign.subject} » à ${count} destinataire(s) (${campaign.audience_display || campaign.audience}) ?`
      )
    ) {
      return;
    }
    setSendingId(campaign.id);
    onFeedback(null);
    try {
      const res = await apiClient.post(`/cms/emails/manage/${campaign.id}/send/`, {});
      onFeedback({
        ok: true,
        text: res.data?.detail || 'Campagne envoyée avec succès.',
      });
      await onRefresh();
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, "Erreur lors de l'envoi groupé.") });
    } finally {
      setSendingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Supprimer définitivement cette campagne e-mail ?')) return;
    try {
      await apiClient.delete(`/cms/emails/manage/${id}/`);
      if (editing?.id === id) {
        setEditing(null);
        setPreviewData(null);
      }
      onFeedback({ ok: true, text: 'Campagne e-mail supprimée.' });
      await onRefresh();
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, 'Suppression impossible.') });
    }
  };

  const inputCls = 'w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B] bg-white';
  const labelCls = 'block text-xs font-bold text-slate-600 mb-1';

  return (
    <div className="space-y-5">
      {/* Bandeau modèles prêts à l'emploi */}
      <div className="p-4 rounded-2xl border border-[#0E7C86]/25 bg-[#F0FAFB] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-display font-bold text-sm text-[#12355B] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0E7C86]" />
              Studio E-mails &amp; Campagnes (toutes catégories avec logo JeMentore)
            </h4>
            <p className="text-xs text-slate-600">
              Créez des e-mails personnalisés (<code className="font-mono">{'{prenom}'}</code>,{' '}
              <code className="font-mono">{'{nom}'}</code>, <code className="font-mono">{'{nom_complet}'}</code>)
              pour anniversaires, événements, infolettres, remerciements ou relances.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openNewDraft()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouvel e-mail vierge</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Modèles rapides :
          </span>
          {EMAIL_PRESET_TEMPLATES.map((preset) => (
            <button
              key={preset.key}
              type="button"
              onClick={() => (editing ? applyPresetToCurrent(preset) : openNewDraft(preset))}
              className="px-3 py-1.5 rounded-full bg-white hover:bg-[#12355B] text-[#12355B] hover:text-white border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              + {preset.chipLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Formulaire de rédaction & prévisualisation */}
      {editing && (
        <form
          onSubmit={handleSaveDraft}
          className="p-5 rounded-2xl border border-[#0E7C86]/30 bg-[#F7FAFC] space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display font-bold text-sm text-[#12355B]">
              {isCreating || !editing.id ? 'Nouvel e-mail CMS' : 'Modifier l’e-mail CMS'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setIsCreating(false);
                setPreviewData(null);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Fermer
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Catégorie *</label>
              <select
                className={inputCls}
                value={editing.category || 'EVENT'}
                onChange={(e) =>
                  setEditing({ ...editing, category: e.target.value as EmailCampaignCategory })
                }
              >
                {EMAIL_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Public cible *</label>
              <select
                className={inputCls}
                value={editing.audience || 'ALL_ACTIVE'}
                onChange={(e) =>
                  setEditing({ ...editing, audience: e.target.value as EmailCampaignAudience })
                }
              >
                {EMAIL_AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className={labelCls}>
                Adresses manuelles supplémentaires (ou liste dédiée si « Adresses manuelles »)
              </label>
              <input
                className={inputCls}
                placeholder="ex : nom1@exemple.fr, nom2@exemple.km"
                value={editing.custom_emails || ''}
                onChange={(e) => setEditing({ ...editing, custom_emails: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelCls}>Objet de l&apos;e-mail *</label>
              <input
                className={inputCls}
                required
                placeholder="Ex : Joyeux anniversaire {prenom} !"
                value={editing.subject || ''}
                onChange={(e) => setEditing({ ...editing, subject: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Salutation</label>
              <input
                className={inputCls}
                value={editing.greeting || ''}
                onChange={(e) => setEditing({ ...editing, greeting: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Texte d&apos;aperçu (preheader)</label>
              <input
                className={inputCls}
                placeholder="Affiché sous l'objet dans Gmail / Apple Mail"
                value={editing.preheader || ''}
                onChange={(e) => setEditing({ ...editing, preheader: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelCls}>Message principal *</label>
              <textarea
                rows={4}
                required
                className={inputCls}
                placeholder="Rédigez votre message (sautez une ligne pour séparer les paragraphes)..."
                value={editing.intro_body || ''}
                onChange={(e) => setEditing({ ...editing, intro_body: e.target.value })}
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelCls}>
                Encadré points clés (une ligne « Libellé : Valeur », optionnel)
              </label>
              <textarea
                rows={2}
                className={inputCls}
                placeholder={'Date : Samedi 28 décembre\nLieu : En visioconférence'}
                value={editing.highlight_items || ''}
                onChange={(e) => setEditing({ ...editing, highlight_items: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Texte du bouton CTA (optionnel)</label>
              <input
                className={inputCls}
                placeholder="Ex : Voir l'événement"
                value={editing.cta_label || ''}
                onChange={(e) => setEditing({ ...editing, cta_label: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Lien du bouton CTA (URL ou /route)</label>
              <input
                className={inputCls}
                placeholder="/missions ou https://jementore.fr/..."
                value={editing.cta_url || ''}
                onChange={(e) => setEditing({ ...editing, cta_url: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Conclusion (optionnel)</label>
              <input
                className={inputCls}
                value={editing.outro_body || ''}
                onChange={(e) => setEditing({ ...editing, outro_body: e.target.value })}
              />
            </div>

            <div>
              <label className={labelCls}>Signature</label>
              <input
                className={inputCls}
                value={editing.signature || ''}
                onChange={(e) => setEditing({ ...editing, signature: e.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => void handlePreview(editing)}
              disabled={previewLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-[#12355B] text-xs font-bold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>{previewLoading ? 'Génération...' : 'Aperçu visuel'}</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer le modèle'}
            </button>
          </div>

          {/* Envoi test rapide lorsque la campagne est déjà enregistrée */}
          {editing.id && (
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Tester cet e-mail avant diffusion groupée
                </label>
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="votre.email@exemple.fr"
                  className={inputCls}
                />
              </div>
              <button
                type="button"
                disabled={sendingId === editing.id}
                onClick={() => void handleSendTest(editing.id as number)}
                className="sm:mt-4 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#12355B] hover:bg-[#1B497A] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5 text-[#FFB627]" />
                <span>Envoyer un test</span>
              </button>
            </div>
          )}
        </form>
      )}

      {/* Panneau de prévisualisation HTML fidèle */}
      {previewData && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-bold text-[#12355B]">Aperçu rendu réel : </span>
              <span className="text-slate-700">{previewData.subject}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EAF7F8] text-[#0A6B74] font-bold">
                <Users className="w-3 h-3" />
                {previewData.estimated_recipients_count} destinataire(s) ciblé(s)
              </span>
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
          <iframe
            title="Aperçu e-mail JeMentore"
            sandbox=""
            srcDoc={previewData.html}
            className="w-full h-[500px] border-0 bg-[#F4F6F8]"
          />
        </div>
      )}

      {/* Automatisations opt-in (Anniversaires, Noël, Ramadan, Pâques...) */}
      <AutomatedEmailsPanel onFeedback={onFeedback} />

      {/* Liste des campagnes et modèles enregistrés */}
      {campaigns.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
          Aucun e-mail créé pour le moment. Choisissez un modèle rapide ci-dessus (Anniversaire, Événement, Infolettre...) pour démarrer.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {campaigns.map((camp) => (
            <div
              key={camp.id}
              className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#12355B]/10 text-[#12355B] text-[11px] font-bold">
                    {camp.category_display || camp.category}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      camp.status === 'SENT'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {camp.status === 'SENT'
                      ? `Envoyé (${camp.sent_count})`
                      : 'Brouillon'}
                  </span>
                </div>

                <div className="font-bold text-sm text-[#12355B] truncate">{camp.subject}</div>
                <div className="text-xs text-slate-500">
                  Public : {camp.audience_display || camp.audience} &bull;{' '}
                  <strong>{camp.estimated_recipients_count ?? 0}</strong> destinataire(s) estimé(s)
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePreview(camp)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#12355B] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#0E7C86]" />
                  <span>Aperçu</span>
                </button>

                <button
                  type="button"
                  disabled={sendingId === camp.id}
                  onClick={() => void handleSendCampaign(camp)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingId === camp.id ? 'Envoi...' : 'Diffuser'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsCreating(false);
                    setEditing(camp);
                  }}
                  className="p-1.5 rounded-lg text-[#12355B] hover:bg-slate-100 cursor-pointer"
                  title="Modifier"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleDelete(camp.id)}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Supprimer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
