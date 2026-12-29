import React, { useState, useEffect } from 'react';
import { apiClient, extractResults } from '../api/client';
import { notifyError } from '../utils/errorBus';
import { Pairing, LiaisonNote } from '../types';
import { MessageSquare, Send, User, Clock, ShieldCheck, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  pairing: Pairing;
}

export const LiaisonNotebookModal: React.FC<Props> = ({ isOpen, onClose, pairing }) => {
  const [notes, setNotes] = useState<LiaisonNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<LiaisonNote[]>(`/matching/pairings/${pairing.id}/notes/`);
      setNotes(extractResults<LiaisonNote>(res.data));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotes();
    }
  }, [isOpen, pairing.id]);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || sending) return;

    try {
      setSending(true);
      const res = await apiClient.post<LiaisonNote>(`/matching/pairings/${pairing.id}/notes/`, {
        message: newMessage.trim(),
      });
      setNotes((prev) => [...prev, res.data]);
      setNewMessage('');
    } catch (err) {
      notifyError(err, "Erreur lors de l'envoi de la note dans le carnet de liaison.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="jm-hero-scale bg-white border border-slate-200 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-[#12355B]">
        <div className="h-1 w-full jm-logo-bar shrink-0" aria-hidden="true" />
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 flex items-start justify-between gap-3 bg-[#F7FAFC]">
          <div className="min-w-0">
            <div className="flex items-start sm:items-center gap-3">
              <span className="p-2.5 rounded-xl bg-[#0E7C86]/10 border border-[#0E7C86]/20 text-[#0E7C86] shrink-0">
                <MessageSquare className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#0A6B74] uppercase tracking-wider block">
                  Carnet de liaison encadré
                </span>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#12355B] leading-snug">
                  Binôme : {pairing.student_details?.first_name} {pairing.student_details?.last_name} ({pairing.student_details?.anonymous_code}) &amp; {pairing.volunteer_details?.first_name}
                </h3>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-2">
              Matière : <strong className="text-[#12355B]">{pairing.subject_details?.name}</strong> • Échanges visibles par le bénévole, la famille et la coordination.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le carnet de liaison"
            className="text-slate-400 hover:text-[#12355B] p-1.5 rounded-xl hover:bg-slate-200/70 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3.5" style={{ backgroundColor: 'var(--jm-surface-subtle)' }}>
          {loading ? (
            <div className="text-center py-12 text-xs text-slate-500">
              Chargement des échanges du carnet de liaison...
            </div>
          ) : notes.length === 0 ? (
            <div className="text-center py-12 space-y-2 bg-white rounded-2xl border border-slate-200 p-6">
              <p className="text-sm font-semibold text-[#12355B]">
                Aucun message dans le carnet de liaison pour le moment.
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Partagez des encouragements, des consignes de travail ou signalez une information utile pour le prochain cours.
              </p>
            </div>
          ) : (
            notes.map((note) => (
              <div
                key={note.id}
                className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#12355B]">{note.author_name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0E7C86]/10 text-[#0A6B74] border border-[#0E7C86]/20">
                      {note.author_role}
                    </span>
                  </div>
                  <span className="text-slate-500 text-[11px] flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {new Date(note.created_at).toLocaleDateString('fr-FR', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {note.message}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Safety Note & Input Form */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-white space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-[#0A6B74] bg-[#EAF7F8] px-3 py-2 rounded-xl border border-[#0E7C86]/25">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#0E7C86]" />
            <span>
              Espace sécurisé conforme à la charte de protection des mineurs : aucun échange de coordonnées personnelles non autorisé.
            </span>
          </div>

          <form onSubmit={handleSend} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Écrire un mot, un conseil ou un encouragement..."
              className="flex-1 text-xs sm:text-sm px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
            />
            <button
              type="submit"
              disabled={!newMessage.trim() || sending}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs sm:text-sm shadow-sm disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Envoi...' : 'Envoyer'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
