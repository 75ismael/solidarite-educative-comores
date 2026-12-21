import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  HeartHandshake,
  MapPin,
  Clock,
  Laptop,
  X,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiClient, formatApiError } from '../api/client';
import { PublicMission } from '../types';
import { useAuth } from '../context/AuthContext';

interface MissionApplyConfirmModalProps {
  mission: PublicMission | null;
  isOpen: boolean;
  onClose: () => void;
  onApplied?: (missionId: number, application: any) => void;
}

export const MissionApplyConfirmModal: React.FC<MissionApplyConfirmModalProps> = ({
  mission,
  isOpen,
  onClose,
  onApplied,
}) => {
  const { user } = useAuth();
  const [motivation, setMotivation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedApp, setConfirmedApp] = useState<any | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMotivation('');
      setError('');
      setConfirmedApp(null);
      setSubmitting(false);
    }
  }, [isOpen, mission?.id]);

  if (!isOpen || !mission) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiClient.post('/volunteering/applications/', {
        mission: mission.id,
        motivation:
          motivation.trim() ||
          'Candidature directe depuis mon profil mentor configuré.',
      });
      setConfirmedApp(res.data);
      if (onApplied) {
        onApplied(mission.id, res.data);
      }
    } catch (err: any) {
      setError(
        formatApiError(
          err,
          "Impossible d'enregistrer votre candidature pour le moment. Veuillez réessayer."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#12355B]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-modal-title"
    >
      <div className="jm-hero-scale relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-[0_28px_70px_-15px_rgba(18,53,91,0.35)] overflow-hidden">
        <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-[#12355B] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {confirmedApp ? (
          <div className="p-6 sm:p-8 text-center space-y-5">
            <div className="relative mx-auto w-16 h-16">
              <div className="w-16 h-16 rounded-full bg-[#FFB627] flex items-center justify-center shadow-md">
                <CheckCircle2 className="w-9 h-9 text-[#12355B]" />
              </div>
              <div className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#0E7C86] border-2 border-white flex items-center justify-center">
                <Sparkles className="w-3 h-3 text-white" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h2
                id="apply-modal-title"
                className="font-display text-xl sm:text-2xl font-bold text-[#12355B]"
              >
                Candidature confirmée !
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Votre candidature pour la mission{' '}
                <strong className="text-[#12355B]">« {mission.title} »</strong> a bien été
                enregistrée et transmise à l&apos;équipe de coordination.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#EAF7F8] border border-[#0E7C86]/25 text-left text-xs text-[#12355B] space-y-1">
              <p className="font-bold">Un e-mail de confirmation vient de vous être envoyé.</p>
              <p className="text-slate-600">
                Vous pouvez suivre le statut de votre candidature depuis votre espace mentor.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Link
                to="/dashboard"
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs sm:text-sm shadow-sm transition-all"
              >
                <span>Mon espace mentor</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 px-5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="p-6 sm:p-8 space-y-5">
            <div className="space-y-1 pr-6">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                <HeartHandshake className="w-3.5 h-3.5" />
                Candidature directe
              </span>
              <h2
                id="apply-modal-title"
                className="font-display text-xl font-bold text-[#12355B]"
              >
                Confirmer votre candidature
              </h2>
              <p className="text-xs text-slate-600">
                Votre profil mentor est complet : vous pouvez postuler directement à cette mission.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-2">
              <div className="font-bold text-sm text-[#12355B] leading-snug">
                {mission.title}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                {mission.subject_name && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 font-semibold text-[#0A6B74]">
                    {mission.subject_name}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200">
                  <MapPin className="w-3 h-3 text-[#0E7C86]" />
                  {mission.city ? `${mission.city} • ` : ''}
                  {mission.island}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200">
                  <Laptop className="w-3 h-3 text-[#12355B]" />
                  {mission.format_display}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200">
                  <Clock className="w-3 h-3 text-[#F26B4F]" />
                  {mission.expected_commitment}
                </span>
              </div>
            </div>

            {user && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Profil mentor vérifié :{' '}
                  <strong>
                    {user.first_name} {user.last_name}
                  </strong>{' '}
                  ({user.email})
                </span>
              </div>
            )}

            <div>
              <label
                htmlFor="modal-mission-motivation"
                className="block text-xs font-semibold text-[#12355B] mb-1.5"
              >
                Un mot pour l&apos;équipe ou précision sur vos disponibilités{' '}
                <span className="font-normal text-slate-500">(facultatif)</span>
              </label>
              <textarea
                id="modal-mission-motivation"
                rows={3}
                value={motivation}
                onChange={(e) => setMotivation(e.target.value)}
                placeholder="Ex : Disponible dès cette semaine le samedi matin pour accompagner l'élève..."
                className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86] focus:ring-2 focus:ring-[#0E7C86]/20 resize-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FFF4F1] border border-[#F26B4F] text-xs text-[#12355B] flex items-start gap-2 font-medium"
              >
                <AlertCircle className="w-4 h-4 text-[#F26B4F] shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="sm:flex-1 py-3 px-4 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="jm-btn-shine sm:flex-[1.5] inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] disabled:opacity-50 text-[#12355B] font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-[#12355B]/30 border-t-[#12355B] rounded-full animate-spin" />
                    <span>Envoi en cours…</span>
                  </>
                ) : (
                  <>
                    <HeartHandshake className="w-4 h-4" />
                    <span>Confirmer et postuler</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
