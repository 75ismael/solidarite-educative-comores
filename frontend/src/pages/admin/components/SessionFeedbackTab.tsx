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

const formatDistinctPersonName = (rawName?: string | null): string => {
  const trimmed = (rawName || '').trim();
  if (!trimmed) return '';
  const words = trimmed.split(/\s+/);
  if (words.length >= 2 && words.every((w) => w.toLowerCase() === words[0].toLowerCase())) {
    return words[0];
  }
  if (words.length >= 2 && words.length % 2 === 0) {
    const half = words.length / 2;
    const firstHalf = words.slice(0, half).join(' ');
    const secondHalf = words.slice(half).join(' ');
    if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
      return firstHalf;
    }
  }
  return trimmed;
};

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
    it.admin_follow_up_status !== 'RESOLVED' &&
    ((it.encountered_issues?.length || 0) > 0 ||
      Boolean((it.improvement_suggestions || '').trim()) ||
      !it.liaison_note_updated);

  const filtered = items.filter((it) => {
    if (filterMode === 'FLAGGED') return isFlagged(it);
    if (filterMode === 'IN_REVIEW') return it.admin_follow_up_status === 'IN_REVIEW';
    if (filterMode === 'RESOLVED') return it.admin_follow_up_status === 'RESOLVED';
    return true;
  });

  const flaggedCount = items.filter(isFlagged).length;
  const inReviewCount = items.filter((i) => i.admin_follow_up_status === 'IN_REVIEW').length;
  const resolvedCount = items.filter((i) => i.admin_follow_up_status === 'RESOLVED').length;

  const CARD_CLS =
    'bg-white text-[#111827] rounded-[16px] border border-[rgba(0,0,0,0.08)] shadow-none';

  return (
    <div className="space-y-5" style={{ colorScheme: 'light' }}>
      <div className={`${CARD_CLS} p-4 sm:p-6 space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#111827] flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#0A6B74]" />
              Retours séances, problèmes &amp; notes d&apos;amélioration
            </h2>
            <p className="text-xs text-[#4B5563] mt-0.5">
              Suivez les difficultés signalées par les bénévoles, le remplissage du carnet de liaison et prenez note des actions à mener.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchFeedback()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[rgba(0,0,0,0.12)] bg-white hover:bg-[#F5F5F7] text-[#111827] text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualiser
          </button>
        </div>

        <div className="jm-apple-segmented" role="tablist" aria-label="Filtrer les retours de séances">
          {(
            [
              ['ALL', `Tous (${items.length})`],
              ['FLAGGED', `À examiner (${flaggedCount})`],
              ['IN_REVIEW', `Pris en note (${inReviewCount})`],
              ['RESOLVED', `Résolus (${resolvedCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filterMode === key}
              onClick={() => setFilterMode(key)}
              className={`jm-apple-segment ${filterMode === key ? 'jm-apple-segment-active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className={`${CARD_CLS} p-10 text-center text-xs text-[#4B5563]`}>
          Chargement des retours de séances...
        </div>
      ) : filtered.length === 0 ? (
        <div className={`${CARD_CLS} p-10 text-center text-xs sm:text-sm text-[#4B5563]`}>
          Aucun retour de séance dans cette catégorie.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const formattedSessionDate = item.scheduled_at
              ? new Date(item.scheduled_at).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })
              : '';
            const volunteerDisplay = formatDistinctPersonName(item.volunteer_name) || 'Bénévole';
            const reviewerDisplay = formatDistinctPersonName(item.admin_reviewed_by_name);
            return (
              <div
                key={item.id}
                className={`${CARD_CLS} p-5 space-y-4 hover:border-[rgba(0,0,0,0.12)] transition-colors`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 border-b border-[rgba(0,0,0,0.06)] pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#111827]">{item.session_title}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EAF7F8] text-[#0A6B74] text-[11px] font-bold">
                        {item.subject_name}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          item.admin_follow_up_status === 'RESOLVED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.admin_follow_up_status === 'IN_REVIEW'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-[#F5F5F7] text-[#4B5563] border-[#E5E7EB]'
                        }`}
                      >
                        {item.admin_follow_up_status_display}
                      </span>
                    </div>
                    <div className="text-xs text-[#4B5563] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>
                        Bénévole :{' '}
                        <strong
                          className="text-[#111827] font-semibold"
                          title={item.volunteer_email ? `${volunteerDisplay} (${item.volunteer_email})` : volunteerDisplay}
                        >
                          {volunteerDisplay}
                        </strong>
                      </span>
                      <span aria-hidden="true">&bull;</span>
                      <span>
                        Élève : <strong className="text-[#111827] font-semibold">{item.student_name}</strong> ({item.student_code})
                      </span>
                      {formattedSessionDate && (
                        <>
                          <span aria-hidden="true">&bull;</span>
                          <span>
                            Séance #{item.session} ({formattedSessionDate})
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-[11px]">
                    <span
                      className={`px-2.5 py-1 rounded-full font-semibold border ${
                        item.liaison_note_updated
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-[#F5F5F7] text-[#4B5563] border-[#E5E7EB]'
                      }`}
                    >
                      {item.liaison_note_updated ? 'Carnet rempli' : 'Carnet non signalé'}
                    </span>
                  </div>
                </div>

                {/* Problèmes rencontrés */}
                {item.encountered_issues_labels?.length > 0 && (
                  <div className="p-3 rounded-2xl bg-[#FEF2F2]/45 border border-[#FECACA]/75 space-y-1.5">
                    <div className="text-[11px] font-bold text-[#991B1B] flex items-center gap-1.5 uppercase tracking-wide">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Problèmes signalés par le bénévole
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {item.encountered_issues_labels.map((label, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-full bg-white border border-[#FECACA] text-[#111827] text-xs font-medium"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Facteurs positifs */}
                {item.mentoring_positives_labels?.length > 0 && (
                  <div className="p-3 rounded-2xl bg-[#ECFDF5]/40 border border-[#A7F3D0]/70 space-y-1.5">
                    <div className="text-[11px] font-bold text-[#065F46] flex items-center gap-1.5 uppercase tracking-wide">
                      <Sparkles className="w-3.5 h-3.5" />
                      Ce qui facilite le bon fonctionnement
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {item.mentoring_positives_labels.map((label, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-full bg-white border border-[#A7F3D0] text-[#065F46] text-xs font-medium"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggestions d'amélioration */}
                {item.improvement_suggestions && (
                  <div className="p-3 rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] text-xs text-[#374151] space-y-1">
                    <div className="font-bold text-[#111827]">Propositions / remarques pour le mentorat :</div>
                    <p className="leading-relaxed whitespace-pre-line">{item.improvement_suggestions}</p>
                  </div>
                )}

                {/* Bloc prise de note Admin / Coordination */}
                {editingId === item.id ? (
                  <div className="p-4 rounded-2xl bg-[#F5F5F7]/80 border border-[#D1D5DB] space-y-3">
                    {item.volunteer_email && (
                      <div className="text-[11px] text-[#4B5563]">
                        Contact bénévole : <span className="font-medium text-[#111827]">{item.volunteer_email}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-[#111827] mb-1">Statut du suivi</label>
                        <select
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as 'NONE' | 'IN_REVIEW' | 'RESOLVED')}
                          className="w-full rounded-xl border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827]"
                        >
                          <option value="NONE">Aucun suivi requis</option>
                          <option value="IN_REVIEW">Pris en note / À suivre</option>
                          <option value="RESOLVED">Résolu</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-[#111827] mb-1">
                          Notes internes (actions, matériel à envoyer, appel famille…)
                        </label>
                        <textarea
                          rows={2}
                          value={draftNotes}
                          onChange={(e) => setDraftNotes(e.target.value)}
                          placeholder="Ex : Contacter la famille pour vérifier la connexion / fournir un livret d'exercices..."
                          className="w-full rounded-xl border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#111827]"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-1.5 rounded-xl border border-[#D1D5DB] bg-white text-xs font-semibold text-[#4B5563] cursor-pointer"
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
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[rgba(0,0,0,0.06)]">
                    <div className="text-xs text-[#4B5563]">
                      {item.admin_notes ? (
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#0A6B74] shrink-0 mt-0.5" />
                          <div>
                            <span className="font-bold text-[#111827]">Note admin : </span>
                            <span>{item.admin_notes}</span>
                            {reviewerDisplay && (
                              <span className="text-[#4B5563]"> — par {reviewerDisplay}</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#4B5563]">Aucune note administrative enregistrée pour cette séance.</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditing(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F5F5F7] text-[#111827] hover:text-[#0A6B74] border border-[#D1D5DB] hover:border-[#0A6B74]/45 text-xs font-semibold shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-1"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                      {item.admin_notes ? 'Modifier la note' : 'Prendre note'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
