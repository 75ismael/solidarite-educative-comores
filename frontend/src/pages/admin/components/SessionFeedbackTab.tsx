import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import { notifyError, notifySuccess } from '../../../utils/errorBus';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  MessageSquareText,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react';

export interface SessionReportFeedbackItem {
  id: number;
  session: number;
  session_title: string;
  scheduled_at: string;
  subject_name: string;
  student_name: string;
  student_code: string;
  volunteer_name: string;
  volunteer_email: string;
  attendance_display: string;
  duration_actual_minutes: number;
  understanding_level: number;
  topics_covered: string;
  remaining_difficulties: string;
  next_steps: string;
  encountered_issues: string[];
  encountered_issues_labels: string[];
  mentoring_positives: string[];
  mentoring_positives_labels: string[];
  improvement_suggestions: string;
  liaison_note_updated: boolean;
  admin_follow_up_status: 'NONE' | 'IN_REVIEW' | 'RESOLVED';
  admin_follow_up_status_display: string;
  admin_notes: string;
  admin_reviewed_by_name: string;
  admin_reviewed_at: string | null;
  submitted_at: string;
}

export const SessionFeedbackTab: React.FC = () => {
  const [items, setItems] = useState<SessionReportFeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'ALL' | 'FLAGGED' | 'IN_REVIEW' | 'RESOLVED'>('ALL');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftNotes, setDraftNotes] = useState('');
  const [draftStatus, setDraftStatus] = useState<'NONE' | 'IN_REVIEW' | 'RESOLVED'>('IN_REVIEW');
  const [savingId, setSavingId] = useState<number | null>(null);

  const fetchFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<SessionReportFeedbackItem[]>('/sessions/reports/feedback/');
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      notifyError(err, 'Impossible de charger les retours de séances.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchFeedback();
  }, [fetchFeedback]);

  const startEditing = (item: SessionReportFeedbackItem) => {
    setEditingId(item.id);
    setDraftNotes(item.admin_notes || '');
    setDraftStatus(
      item.admin_follow_up_status === 'NONE' ? 'IN_REVIEW' : item.admin_follow_up_status
    );
  };

  const handleSaveNotes = async (itemId: number) => {
    setSavingId(itemId);
    try {
      const res = await apiClient.patch<SessionReportFeedbackItem>(
        `/sessions/reports/${itemId}/admin-notes/`,
        {
          admin_notes: draftNotes.trim(),
          admin_follow_up_status: draftStatus,
        }
      );
      setItems((prev) => prev.map((it) => (it.id === itemId ? res.data : it)));
      setEditingId(null);
      notifySuccess('Note administrative enregistrée pour le suivi du mentorat.');
    } catch (err) {
      notifyError(err, "Impossible d'enregistrer votre note.");
    } finally {
      setSavingId(null);
    }
  };

  const isFlagged = (it: SessionReportFeedbackItem) =>
    (it.encountered_issues?.length || 0) > 0 ||
    Boolean((it.improvement_suggestions || '').trim()) ||
    !it.liaison_note_updated;

  const filtered = items.filter((it) => {
    if (filterMode === 'FLAGGED') return isFlagged(it);
    if (filterMode === 'IN_REVIEW') return it.admin_follow_up_status === 'IN_REVIEW';
    if (filterMode === 'RESOLVED') return it.admin_follow_up_status === 'RESOLVED';
    return true;
  });

  const flaggedCount = items.filter(isFlagged).length;
  const inReviewCount = items.filter((i) => i.admin_follow_up_status === 'IN_REVIEW').length;

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#12355B] flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#0E7C86]" />
              Retours séances, problèmes &amp; notes d&apos;amélioration
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Suivez les difficultés signalées par les bénévoles, le remplissage du carnet de liaison et prenez note des actions à mener.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchFeedback()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#12355B] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['ALL', `Tous (${items.length})`],
              ['FLAGGED', `À examiner (${flaggedCount})`],
              ['IN_REVIEW', `Pris en note (${inReviewCount})`],
              ['RESOLVED', 'Résolus'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilterMode(key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                filterMode === key
                  ? 'bg-[#12355B] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-xs text-slate-500">
          Chargement des retours de séances...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-xs sm:text-sm text-slate-500">
          Aucun retour de séance dans cette catégorie.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#12355B]">{item.session_title}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EAF7F8] text-[#0A6B74] text-[11px] font-bold">
                      {item.subject_name}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        item.admin_follow_up_status === 'RESOLVED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : item.admin_follow_up_status === 'IN_REVIEW'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {item.admin_follow_up_status_display}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Bénévole : <strong className="text-[#12355B]">{item.volunteer_name}</strong> ({item.volunteer_email})
                    &bull; Élève : <strong className="text-[#12355B]">{item.student_name}</strong> ({item.student_code})
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-[11px]">
                  <span
                    className={`px-2.5 py-1 rounded-full font-bold border ${
                      item.liaison_note_updated
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {item.liaison_note_updated ? 'Carnet rempli' : 'Carnet non signalé'}
                  </span>
                </div>
              </div>

              {/* Problèmes rencontrés */}
              {item.encountered_issues_labels?.length > 0 && (
                <div className="p-3 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F]/30 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#D95338] flex items-center gap-1.5 uppercase tracking-wide">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Problèmes signalés par le bénévole
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.encountered_issues_labels.map((label, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-full bg-white border border-[#F26B4F]/35 text-[#12355B] text-xs font-semibold"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Facteurs positifs */}
              {item.mentoring_positives_labels?.length > 0 && (
                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5 uppercase tracking-wide">
                    <Sparkles className="w-3.5 h-3.5" />
                    Ce qui facilite le bon fonctionnement
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.mentoring_positives_labels.map((label, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-900 text-xs font-semibold"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggestions d'amélioration */}
              {item.improvement_suggestions && (
                <div className="p-3 rounded-2xl bg-[#F7FAFC] border border-slate-200 text-xs text-slate-700 space-y-1">
                  <div className="font-bold text-[#12355B]">Propositions / remarques pour le mentorat :</div>
                  <p className="leading-relaxed whitespace-pre-line">{item.improvement_suggestions}</p>
                </div>
              )}

              {/* Bloc prise de note Admin / Coordination */}
              {editingId === item.id ? (
                <div className="p-4 rounded-2xl bg-[#EAF7F8]/60 border border-[#0E7C86]/30 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#12355B] mb-1">Statut du suivi</label>
                      <select
                        value={draftStatus}
                        onChange={(e) => setDraftStatus(e.target.value as 'NONE' | 'IN_REVIEW' | 'RESOLVED')}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#12355B]"
                      >
                        <option value="NONE">Aucun suivi requis</option>
                        <option value="IN_REVIEW">Pris en note / À suivre</option>
                        <option value="RESOLVED">Résolu</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#12355B] mb-1">
                        Notes internes (actions, matériel à envoyer, appel famille…)
                      </label>
                      <textarea
                        rows={2}
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        placeholder="Ex : Contacter la famille pour vérifier la connexion / fournir un livret d'exercices..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#12355B]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => void handleSaveNotes(item.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingId === item.id ? 'Enregistrement...' : 'Enregistrer la note'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="text-xs text-slate-600">
                    {item.admin_notes ? (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[#12355B]">Note admin : </span>
                          <span>{item.admin_notes}</span>
                          {item.admin_reviewed_by_name && (
                            <span className="text-slate-400"> — par {item.admin_reviewed_by_name}</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-slate-400">Aucune note administrative enregistrée pour cette séance.</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => startEditing(item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#12355B] hover:bg-[#0E7C86] text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    {item.admin_notes ? 'Modifier la note' : 'Prendre note'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
