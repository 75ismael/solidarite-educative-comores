import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Reveal } from '../../components/Reveal';
import {
  ShieldAlert,
  CheckCircle2,
  Lock,
  AlertTriangle,
  AlertCircle,
  FileWarning,
  ShieldCheck,
  ArrowRight,
  Mail,
  LogIn,
  UserCheck,
} from 'lucide-react';

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';
const inputCls = (hasError?: boolean) =>
  `w-full text-sm px-4 py-3 rounded-xl bg-white text-[#12355B] placeholder-slate-400 border transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-[#F26B4F] focus:border-[#F26B4F] focus:ring-[#F26B4F]/20'
      : 'border-slate-200 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

export const ConfidentialReportPage: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [reportNumber, setReportNumber] = useState('');
  const [globalError, setGlobalError] = useState('');
  const [detailsError, setDetailsError] = useState('');

  const [form, setForm] = useState({
    reporter_name: '',
    reporter_contact: '',
    reporter_role: 'Parent',
    category: 'SAFETY_CONCERN',
    details: '',
  });

  useEffect(() => {
    if (user) {
      const defaultRole =
        user.role === 'VOLUNTEER'
          ? 'Bénévole'
          : user.role === 'PARENT'
          ? 'Parent'
          : user.role === 'COORDINATOR' || user.role === 'ADMIN' || user.role === 'SAFEGUARDING_OFFICER'
          ? 'Enseignant'
          : 'Tiers';
      setForm((prev) => ({
        ...prev,
        reporter_name: prev.reporter_name || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        reporter_contact: prev.reporter_contact || user.phone || user.email || '',
        reporter_role: prev.reporter_role || defaultRole,
      }));
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');
    setDetailsError('');

    if (form.details.trim().length < 15) {
      setDetailsError('Veuillez décrire les faits constatés en quelques mots (au moins 15 caractères).');
      const el = document.getElementById('field-details');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post('/safeguarding/reports/submit/', {
        ...form,
        reporter_name: form.reporter_name.trim(),
        reporter_contact: form.reporter_contact.trim(),
        details: form.details.trim(),
      });
      setReportNumber(res.data.report_number || 'SIG-RECU');
      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      setGlobalError(
        formatApiError(err, 'Une erreur est survenue lors de la transmission du signalement.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div>
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-14">
        <div className="jm-hero-scale max-w-lg w-full bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-[0_24px_60px_-20px_rgba(18,53,91,0.18)]">
          <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
          <div className="p-7 sm:p-9 text-center space-y-6">
            <div className="mx-auto w-20 h-20 rounded-full bg-[#0E7C86] flex items-center justify-center shadow-lg">
              <CheckCircle2 className="w-10 h-10 text-white" />
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Signalement transmis
              </h1>
              <p className="text-slate-600 text-sm leading-relaxed">
                Votre message a été adressé en toute confidentialité au Responsable de la protection des mineurs.
              </p>
            </div>

            <div className="bg-[#F7FAFC] border border-slate-200 rounded-2xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#0A6B74] uppercase tracking-wider">
                Référence du signalement
              </p>
              <p className="text-2xl font-mono font-extrabold text-[#12355B] tracking-widest bg-white border border-slate-200 rounded-xl py-3 px-4">
                {reportNumber}
              </p>
              <p className="text-xs text-slate-600">
                Conservez ce numéro si vous souhaitez assurer un suivi ultérieur auprès de la cellule de protection.
              </p>
            </div>

            <div className="bg-[#0E7C86]/10 border border-[#0E7C86]/25 rounded-2xl p-4 text-left space-y-1.5 text-xs text-[#12355B]">
              <p className="font-bold">Prise en charge immédiate :</p>
              <p className="text-slate-700 leading-relaxed">
                L’équipe habilitée applique le protocole d’évaluation et prend les mesures de protection adaptées dans les plus brefs délais.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link
                to="/charte-ethique"
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white font-bold text-sm shadow-md transition-all"
              >
                <span>Consulter la charte</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/"
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-sm transition-all"
              >
                <span>Retour à l’accueil</span>
              </Link>
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F7FAFC] pb-16">
      {/* 1. En-tête JeMentore avec filigrane sur le côté droit uniquement */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-30" aria-hidden="true" />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="hidden md:block absolute -right-14 top-1/2 -translate-y-1/2 w-72 h-72 opacity-[0.07] brightness-0 invert pointer-events-none select-none jm-watermark-drift"
        />

        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-12 space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F26B4F]/20 border border-[#F26B4F]/40 text-xs font-bold text-[#FFB627]">
            <ShieldAlert className="w-3.5 h-3.5 text-[#F26B4F]" />
            <span>Canal confidentiel &bull; Protection des mineurs</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Signaler une situation préoccupante
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Ce canal protégé est réservé aux membres connectés de la plateforme (parents, bénévoles, encadrants) pour signaler une difficulté ou un risque concernant un élève. Les signalements sont traités exclusivement par le Responsable de la protection des mineurs.
          </p>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Corps de page en une colonne */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 space-y-6 relative z-10">
        {/* Alerte urgence immédiate */}
        <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF4F1] border border-[#F26B4F]/45 text-[#12355B] text-xs sm:text-sm leading-relaxed flex items-start gap-3.5 shadow-xs">
          <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#D95338] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <strong className="font-display block font-bold text-[#12355B] mb-0.5">
              En cas de danger physique immédiat
            </strong>
            <p className="text-slate-700 text-xs leading-relaxed">
              Si un enfant est en situation de danger grave et immédiat, contactez sans délai les secours locaux ou les autorités compétentes avant de compléter ce formulaire.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center">
            <div className="w-7 h-7 border-2 border-[#0E7C86] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-600 mt-3">Vérification de votre session…</p>
          </div>
        ) : !user ? (
          <section className="bg-white rounded-3xl border border-slate-200 p-7 sm:p-9 shadow-sm text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#12355B]">
                Connexion membre requise
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Par mesure de sécurité et de traçabilité, seuls les membres connectés peuvent déposer un signalement de protection des mineurs sur cette page.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to="/login?redirect=%2Fsignalement-protection"
                className="jm-btn-shine w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white font-bold text-sm shadow-md transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>Se connecter pour signaler</span>
              </Link>
              <Link
                to="/contact"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-sm transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>Contacter la coordination</span>
              </Link>
            </div>
          </section>
        ) : (
          <>
            <div className="p-4 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0E7C86] text-white flex items-center justify-center font-bold text-sm shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#12355B] truncate">
                  {user.first_name} {user.last_name}
                </p>
                <p className="text-xs text-slate-600 truncate">
                  {user.email} &bull; {user.role_display || user.role}
                </p>
              </div>
            </div>

            {globalError && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-sm flex items-start gap-2.5 font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F] mt-0.5" />
                <span>{globalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Groupe 1 : Situation constatée */}
              <Reveal variant="up">
              <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                  <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#D95338] flex items-center justify-center shrink-0">
                    <FileWarning className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#12355B]">
                      1. Situation signalée
                    </h2>
                    <p className="text-xs text-slate-600">
                      Décrivez les faits observés le plus précisément possible.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="report-role" className={labelCls}>
                      Votre rôle dans l’association ou auprès de l’élève *
                    </label>
                    <select
                      id="report-role"
                      value={form.reporter_role}
                      onChange={(e) => setForm({ ...form, reporter_role: e.target.value })}
                      className={inputCls(false)}
                    >
                      <option value="Parent">Parent / Représentant légal</option>
                      <option value="Bénévole">Bénévole tuteur</option>
                      <option value="Enseignant">Enseignant / Établissement / Équipe</option>
                      <option value="Élève">Élève accompagné</option>
                      <option value="Tiers">Autre membre</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="report-category" className={labelCls}>
                      Nature de la situation *
                    </label>
                    <select
                      id="report-category"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className={inputCls(false)}
                    >
                      <option value="SAFETY_CONCERN">Inquiétude relative à la sécurité ou au bien-être</option>
                      <option value="BEHAVIOR">Comportement suspect ou inapproprié</option>
                      <option value="EMERGENCY">Difficulté familiale, matérielle ou scolaire grave</option>
                      <option value="ETHICAL_BREACH">Manquement à la charte ou à la confidentialité</option>
                    </select>
                  </div>

                  <div id="field-details">
                    <label htmlFor="report-details" className={labelCls}>
                      Description détaillée et factuelle des faits *
                    </label>
                    <textarea
                      id="report-details"
                      required
                      rows={5}
                      placeholder="Précisez les faits constatés, les dates approximatives, le contexte ou toute information utile à l’évaluation…"
                      value={form.details}
                      onChange={(e) => {
                        setForm({ ...form, details: e.target.value });
                        if (detailsError) setDetailsError('');
                      }}
                      className={inputCls(!!detailsError) + ' resize-none'}
                    />
                    {detailsError && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {detailsError}
                      </p>
                    )}
                  </div>
                </div>
              </section>
              </Reveal>

              {/* Groupe 2 : Coordonnées de suivi */}
              <Reveal variant="up">
              <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                  <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#12355B]">
                      2. Coordonnées de suivi
                    </h2>
                    <p className="text-xs text-slate-600">
                      Pré-remplies depuis votre compte membre (modifiables pour ce signalement).
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="report-name" className={labelCls}>
                      Nom et prénom{' '}
                      <span className="font-normal text-slate-500">(facultatif)</span>
                    </label>
                    <input
                      id="report-name"
                      type="text"
                      placeholder="Nom et prénom du déclarant"
                      value={form.reporter_name}
                      onChange={(e) => setForm({ ...form, reporter_name: e.target.value })}
                      className={inputCls(false)}
                    />
                  </div>

                  <div>
                    <label htmlFor="report-contact" className={labelCls}>
                      Téléphone, WhatsApp ou e-mail{' '}
                      <span className="font-normal text-slate-500">(facultatif)</span>
                    </label>
                    <input
                      id="report-contact"
                      type="text"
                      placeholder="Ex : +269 ... ou votre@email.com"
                      value={form.reporter_contact}
                      onChange={(e) => setForm({ ...form, reporter_contact: e.target.value })}
                      className={inputCls(false)}
                    />
                  </div>
                </div>
              </section>
              </Reveal>

              {/* Bouton unique bien visible */}
              <button
                type="submit"
                disabled={submitting}
                className="jm-btn-shine w-full py-4 px-6 rounded-full bg-[#F26B4F] hover:bg-[#D95338] disabled:opacity-50 text-white font-bold text-sm sm:text-base shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Transmission sécurisée…</span>
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-5 h-5" />
                    <span>Transmettre le signalement confidentiel</span>
                  </>
                )}
              </button>
            </form>
          </>
        )}

        {/* Encart charte & contact */}
        <Reveal variant="up">
        <aside className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-sm sm:text-base text-[#12355B]">
                Notre engagement protection des mineurs
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Consultez nos règles éthiques complètes ou contactez directement la coordination.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/charte-ethique"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <span>Charte éthique</span>
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Contact</span>
            </Link>
          </div>
        </aside>
        </Reveal>
      </div>
    </div>
  );
};
