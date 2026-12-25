import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import { AutomatedEmailRule, AutomatedEmailTriggerType, EmailCampaignAudience } from '../adminTypes';
import { EMAIL_AUDIENCE_OPTIONS } from './emailCampaignPresets';
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  Play,
  Plus,
  Power,
  Sparkles,
} from 'lucide-react';

interface AutomatedEmailsPanelProps {
  onFeedback: (fb: { ok: boolean; text: string } | null) => void;
}

export const AutomatedEmailsPanel: React.FC<AutomatedEmailsPanelProps> = ({ onFeedback }) => {
  const [rules, setRules] = useState<AutomatedEmailRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomatedEmailRule | null>(null);
  const [creating, setCreating] = useState(false);
  const [newRule, setNewRule] = useState({
    name: '',
    code: '',
    trigger_type: 'CUSTOM_DATE' as AutomatedEmailTriggerType,
    scheduled_date: '',
    fixed_month: 1,
    fixed_day: 1,
    audience: 'ALL_ACTIVE' as EmailCampaignAudience,
    subject: '',
    intro_body: '',
  });

  const fetchRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<AutomatedEmailRule[]>('/cms/automated-emails/');
      setRules(Array.isArray(res.data) ? res.data : (res.data as any)?.results || []);
    } catch {
      setRules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRules();
  }, [fetchRules]);

  const handleToggle = async (rule: AutomatedEmailRule) => {
    setBusyId(rule.id);
    onFeedback(null);
    try {
      const res = await apiClient.patch<AutomatedEmailRule>(`/cms/automated-emails/${rule.id}/`, {
        is_enabled: !rule.is_enabled,
      });
      setRules((prev) => prev.map((r) => (r.id === rule.id ? res.data : r)));
      onFeedback({
        ok: true,
        text: res.data.is_enabled
          ? `Automatisation « ${rule.name} » activée.`
          : `Automatisation « ${rule.name} » désactivée.`,
      });
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, 'Impossible de modifier cette règle.') });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRule) return;
    setBusyId(editingRule.id);
    onFeedback(null);
    try {
      const res = await apiClient.patch<AutomatedEmailRule>(`/cms/automated-emails/${editingRule.id}/`, {
        name: editingRule.name,
        audience: editingRule.audience,
        scheduled_date: editingRule.scheduled_date || null,
        fixed_month: editingRule.fixed_month || null,
        fixed_day: editingRule.fixed_day || null,
        subject: editingRule.subject,
        greeting: editingRule.greeting,
        intro_body: editingRule.intro_body,
        outro_body: editingRule.outro_body,
      });
      setRules((prev) => prev.map((r) => (r.id === editingRule.id ? res.data : r)));
      setEditingRule(null);
      onFeedback({ ok: true, text: `Règle « ${res.data.name} » enregistrée.` });
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, 'Impossible d’enregistrer cette règle.') });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = (newRule.code || newRule.name)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!slug || !newRule.name.trim() || !newRule.subject.trim() || !newRule.intro_body.trim()) {
      onFeedback({ ok: false, text: 'Veuillez renseigner le nom, l’objet et le message.' });
      return;
    }
    setRunning(true);
    onFeedback(null);
    try {
      const res = await apiClient.post<AutomatedEmailRule>('/cms/automated-emails/', {
        code: slug,
        name: newRule.name.trim(),
        trigger_type: newRule.trigger_type,
        is_enabled: false,
        scheduled_date: newRule.trigger_type === 'CUSTOM_DATE' ? newRule.scheduled_date || null : null,
        fixed_month: newRule.trigger_type === 'FIXED_DATE' ? newRule.fixed_month : null,
        fixed_day: newRule.trigger_type === 'FIXED_DATE' ? newRule.fixed_day : null,
        category: 'EVENT',
        audience: newRule.audience,
        subject: newRule.subject.trim(),
        greeting: 'Bonjour {prenom},',
        intro_body: newRule.intro_body.trim(),
      });
      setRules((prev) => [...prev, res.data]);
      setCreating(false);
      setNewRule({
        name: '',
        code: '',
        trigger_type: 'CUSTOM_DATE',
        scheduled_date: '',
        fixed_month: 1,
        fixed_day: 1,
        audience: 'ALL_ACTIVE',
        subject: '',
        intro_body: '',
      });
      onFeedback({ ok: true, text: `Fête « ${res.data.name} » ajoutée (désactivée par défaut).` });
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, 'Impossible de créer la règle.') });
    } finally {
      setRunning(false);
    }
  };

  const handleRunNow = async (dryRun: boolean) => {
    setRunning(true);
    onFeedback(null);
    try {
      const res = await apiClient.post<{
        date: string;
        dry_run: boolean;
        total_sent: number;
        rules: Array<{ name: string; sent_count: number; matched_count: number }>;
      }>('/cms/automated-emails/run/', { dry_run: dryRun });

      const detail = res.data.rules.length
        ? res.data.rules.map((r) => `${r.name}: ${r.sent_count}/${r.matched_count}`).join(' • ')
        : 'Aucune règle active ne correspond à la date du jour.';

      onFeedback({
        ok: true,
        text: dryRun
          ? `Simulation (${res.data.date}) : ${res.data.total_sent} e-mail(s) prêt(s). ${detail}`
          : `Exécution (${res.data.date}) : ${res.data.total_sent} e-mail(s) envoyé(s). ${detail}`,
      });
      if (!dryRun) {
        await fetchRules();
      }
    } catch (err) {
      onFeedback({ ok: false, text: formatApiError(err, 'Erreur lors de l’exécution automatique.') });
    } finally {
      setRunning(false);
    }
  };

  const describeSchedule = (rule: AutomatedEmailRule) => {
    if (rule.trigger_type === 'BIRTHDAY') return 'Chaque jour selon la date de naissance';
    if (rule.trigger_type === 'FIXED_DATE' && rule.fixed_day && rule.fixed_month) {
      return `Chaque année le ${String(rule.fixed_day).padStart(2, '0')}/${String(rule.fixed_month).padStart(2, '0')}`;
    }
    return rule.scheduled_date ? `Programmé le ${rule.scheduled_date}` : 'Date variable à définir';
  };

  return (
    <div className="p-5 rounded-2xl border border-slate-200 bg-white space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h4 className="font-display font-bold text-sm text-[#12355B] flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-[#0E7C86]" />
            E-mails automatiques optionnels (Anniversaires, Noël, Ramadan, Pâques…)
          </h4>
          <p className="text-xs text-slate-600 mt-0.5">
            Activez uniquement les occasions souhaitées : les règles désactivées n&apos;envoient rien. Exécution quotidienne sans doublon.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunNow(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#12355B] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0E7C86]" />
            <span>Simuler aujourd&apos;hui</span>
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunNow(false)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 text-[#FFB627]" />
            <span>Lancer les envois du jour</span>
          </button>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter une fête</span>
          </button>
        </div>
      </div>

      {creating && (
        <form onSubmit={handleCreateRule} className="p-4 rounded-2xl border border-[#0E7C86]/30 bg-[#F7FAFC] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Nom de la fête *</label>
              <input
                type="text"
                placeholder="Ex : Aïd el-Adha"
                value={newRule.name}
                onChange={(e) => setNewRule({ ...newRule, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Type de date</label>
              <select
                value={newRule.trigger_type}
                onChange={(e) => setNewRule({ ...newRule, trigger_type: e.target.value as AutomatedEmailTriggerType })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                <option value="CUSTOM_DATE">Date variable (AAAA-MM-JJ)</option>
                <option value="FIXED_DATE">Date fixe annuelle (Jour / Mois)</option>
              </select>
            </div>
            {newRule.trigger_type === 'CUSTOM_DATE' ? (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Date prévue</label>
                <input
                  type="date"
                  value={newRule.scheduled_date}
                  onChange={(e) => setNewRule({ ...newRule, scheduled_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Jour</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={newRule.fixed_day}
                    onChange={(e) => setNewRule({ ...newRule, fixed_day: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Mois</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={newRule.fixed_month}
                    onChange={(e) => setNewRule({ ...newRule, fixed_month: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                  />
                </div>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Objet de l&apos;e-mail *</label>
              <input
                type="text"
                value={newRule.subject}
                onChange={(e) => setNewRule({ ...newRule, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Public cible</label>
              <select
                value={newRule.audience}
                onChange={(e) => setNewRule({ ...newRule, audience: e.target.value as EmailCampaignAudience })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                {EMAIL_AUDIENCE_OPTIONS.filter((o) => o.value !== 'CUSTOM').map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Message *</label>
            <textarea
              rows={3}
              value={newRule.intro_body}
              onChange={(e) => setNewRule({ ...newRule, intro_body: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={running}
              className="px-4 py-1.5 rounded-xl bg-[#0E7C86] text-white text-xs font-bold cursor-pointer"
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {editingRule && (
        <form onSubmit={handleSaveRule} className="p-4 rounded-2xl border border-[#0E7C86]/30 bg-[#F7FAFC] space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="font-bold text-xs text-[#12355B]">Modifier : {editingRule.name}</h5>
            <button
              type="button"
              onClick={() => setEditingRule(null)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Fermer
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Public cible</label>
              <select
                value={editingRule.audience}
                onChange={(e) => setEditingRule({ ...editingRule, audience: e.target.value as EmailCampaignAudience })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                {EMAIL_AUDIENCE_OPTIONS.filter((o) => o.value !== 'CUSTOM').map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            {editingRule.trigger_type === 'CUSTOM_DATE' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Date de la fête</label>
                <input
                  type="date"
                  value={editingRule.scheduled_date || ''}
                  onChange={(e) => setEditingRule({ ...editingRule, scheduled_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Objet</label>
              <input
                type="text"
                value={editingRule.subject}
                onChange={(e) => setEditingRule({ ...editingRule, subject: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Message principal</label>
            <textarea
              rows={3}
              value={editingRule.intro_body}
              onChange={(e) => setEditingRule({ ...editingRule, intro_body: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingRule(null)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={busyId === editingRule.id}
              className="px-4 py-1.5 rounded-xl bg-[#0E7C86] text-white text-xs font-bold cursor-pointer"
            >
              Sauvegarder
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-6 text-center text-xs text-slate-400">Chargement des automatisations…</div>
      ) : (
        <div className="divide-y divide-slate-100">
          {rules.map((rule) => (
            <div key={rule.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-xs sm:text-sm text-[#12355B]">{rule.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      rule.is_enabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {rule.is_enabled ? <CheckCircle2 className="w-3 h-3" /> : <Power className="w-3 h-3" />}
                    {rule.is_enabled ? 'Activé' : 'Désactivé'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {describeSchedule(rule)} &bull; Public : {rule.audience_display || rule.audience}
                  {rule.last_sent_count > 0 && ` • Dernier envoi : ${rule.last_sent_count} destinataire(s)`}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === rule.id}
                  onClick={() => void handleToggle(rule)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    rule.is_enabled
                      ? 'border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      : 'bg-[#0E7C86] text-white hover:bg-[#0A6B74]'
                  }`}
                >
                  {rule.is_enabled ? 'Désactiver' : 'Activer'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingRule(rule)}
                  className="p-1.5 rounded-lg text-[#12355B] hover:bg-slate-100 cursor-pointer"
                  title="Configurer date et message"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
