import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { PublicMission } from '../../types';
import {
  HeartHandshake,
  CheckCircle2,
  AlertCircle,
  User as UserIcon,
  Eye,
  EyeOff,
  Sparkles,
  ArrowRight,
  LogOut,
  ExternalLink,
  HelpCircle,
  Mail,
  RefreshCw,
  ShieldCheck,
  Clock,
  Award,
  BookOpen,
  Lock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Reveal } from '../../components/Reveal';
import { getDeviceId } from '../../utils/device';
import { MissionApplyConfirmModal } from '../../components/MissionApplyConfirmModal';

const TIMELINE_STEPS = [
  { num: 1, title: 'Inscription', desc: 'Nom, prénom, e-mail & mot de passe' },
  { num: 2, title: 'Vérification', desc: 'Confirmation de votre adresse e-mail' },
  { num: 3, title: 'Profil mentor', desc: 'Matières, créneaux & charte éthique' },
  { num: 4, title: 'Missions', desc: 'Candidature directe avec confirmation' },
];

const PENDING_MISSION_KEY = 'pending_mentor_mission_id';

type FieldErrors = Record<string, string>;

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';
const inputCls = (hasError?: boolean) =>
  `w-full text-sm px-4 py-3 rounded-xl border transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'bg-white text-[#12355B] placeholder-slate-400 border-[#F26B4F] focus:border-[#F26B4F] focus:ring-[#F26B4F]/20'
      : 'bg-white text-[#12355B] placeholder-slate-400 border-slate-200 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

export const ApplyVolunteerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get('mission');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [targetMission, setTargetMission] = useState<PublicMission | null>(null);
  const [alreadyApplied, setAlreadyApplied] = useState<{
    id: number;
    status_display?: string;
    status: string;
  } | null>(null);
  const [showApplyModal, setShowApplyModal] = useState(false);

  const [registeredEmail, setRegisteredEmail] = useState('');
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendStatus, setResendStatus] = useState('');

  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    last_name: '',
    first_name: '',
    email: '',
    password: '',
  });

  const setField = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  useEffect(() => {
    if (missionId) {
      localStorage.setItem(PENDING_MISSION_KEY, missionId);
      apiClient
        .get<PublicMission>(`/volunteering/missions/${missionId}/`)
        .then((res) => setTargetMission(res.data))
        .catch(() => {});
    }
  }, [missionId]);

  useEffect(() => {
    if (user && missionId) {
      apiClient
        .get<any[]>(`/volunteering/applications/?mission_id=${missionId}`)
        .then((res) => {
          const apps = extractResults<{
            id: number;
            mission: number;
            status_display?: string;
            status: string;
          }>(res.data);
          const existing = apps.find((a) => a.mission === parseInt(missionId, 10));
          if (existing) setAlreadyApplied(existing);
        })
        .catch(() => {});
    }
  }, [user, missionId]);

  // Si l'utilisateur est déjà connecté avec e-mail vérifié mais profil non configuré,
  // l'envoyer directement sur la page de configuration du profil mentor.
  if (user && user.email_verified && !user.mentor_profile_completed) {
    return (
      <Navigate
        to={`/configurer-profil${missionId ? `?mission=${missionId}` : ''}`}
        replace
      />
    );
  }

  const handleResendConfirmation = async (targetEmail: string) => {
    if (!targetEmail) return;
    setResendingEmail(true);
    setResendStatus('');
    try {
      const res = await apiClient.post('/auth/resend-confirmation/', {
        email: targetEmail.trim().toLowerCase(),
        device_id: getDeviceId(),
      });
      setResendStatus(res.data?.detail || 'Un nouveau lien de confirmation vient de vous être envoyé.');
    } catch (err: any) {
      setResendStatus(formatApiError(err, "Impossible d'envoyer un nouveau lien."));
    } finally {
      setResendingEmail(false);
    }
  };

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};
    if (!form.last_name.trim()) errors.last_name = 'Veuillez indiquer votre nom.';
    if (!form.first_name.trim()) errors.first_name = 'Veuillez indiquer votre prénom.';
    if (!form.email.trim() || !form.email.includes('@')) {
      errors.email = 'Veuillez saisir une adresse e-mail valide.';
    }
    if (form.password.length < 6) {
      errors.password = 'Votre mot de passe doit comporter au moins 6 caractères.';
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstKey = Object.keys(errors)[0];
      const el = document.getElementById(`field-${firstKey}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    try {
      const emailTrimmed = form.email.trim().toLowerCase();
      if (missionId) {
        localStorage.setItem(PENDING_MISSION_KEY, missionId);
      }

      await apiClient.post('/auth/register/', {
        email: emailTrimmed,
        password: form.password,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        role: 'VOLUNTEER',
        device_id: getDeviceId(),
      });

      setRegisteredEmail(emailTrimmed);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setGlobalError(
        formatApiError(
          err,
          "Erreur lors de la création de votre compte mentor. Veuillez vérifier les informations saisies."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(
    missionId ? `/configurer-profil?mission=${missionId}` : '/configurer-profil'
  )}`;

  // Écran post-inscription : vérification e-mail requise avant de configurer le profil
  const emailPendingAddress = registeredEmail || (user && !user.email_verified ? user.email : '');
  if (emailPendingAddress) {
    return (
      <div className="bg-[#F7F5F0] min-h-[calc(100vh-5rem)]">
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-12 sm:py-16">
          <div className="jm-hero-scale max-w-xl w-full bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-[0_24px_60px_-20px_rgba(18,53,91,0.16)]">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-7 sm:p-10 text-center space-y-6">
              <div className="relative mx-auto w-20 h-20">
                <div className="w-20 h-20 rounded-full bg-[#0E7C86]/15 flex items-center justify-center">
                  <Mail className="w-10 h-10 text-[#0E7C86]" />
                </div>
                <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#FFB627] border-2 border-white flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5 text-[#12355B]" />
                </div>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                  Vérifiez votre boîte e-mail !
                </h1>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Votre compte mentor a été créé pour{' '}
                  <strong className="text-[#12355B]">{emailPendingAddress}</strong>.
                  Cliquez sur le lien reçu par e-mail pour confirmer votre adresse et commencer la configuration de votre profil.
                </p>
              </div>

              <div className="bg-[#FAF9F6] border border-slate-200 rounded-2xl p-4 sm:p-5 text-left space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#0A6B74]">Prochaines étapes</p>
                <ul className="text-xs sm:text-sm text-slate-700 space-y-1.5">
                  <li>1. Ouvrez l&apos;e-mail de confirmation JeMentore (pensez aux spams).</li>
                  <li>2. Cliquez sur le bouton de validation : votre profil de configuration s&apos;ouvrira directement.</li>
                  <li>3. Renseignez vos matières &amp; disponibilités pour postuler en un clic.</li>
                </ul>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handleResendConfirmation(emailPendingAddress)}
                  disabled={resendingEmail}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full border border-slate-200 hover:bg-slate-50 text-[#12355B] font-bold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${resendingEmail ? 'animate-spin' : ''}`} />
                  <span>
                    {resendingEmail ? 'Envoi en cours...' : "Renvoyer l'e-mail de confirmation"}
                  </span>
                </button>

                {resendStatus && (
                  <p className="text-xs text-[#0A6B74] bg-[#EAF7F8] border border-[#0E7C86]/25 rounded-xl p-3">
                    {resendStatus}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <Link
                    to="/login"
                    className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md transition-all"
                  >
                    <span>Se connecter</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  {user && (
                    <button
                      type="button"
                      onClick={logout}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-sm transition-all cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Changer de compte</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Utilisateur déjà connecté avec un profil mentor complet
  if (user && user.mentor_profile_completed) {
    return (
      <div className="bg-[#F7F5F0] pb-16">
        <section className="relative bg-[#12355B] text-white overflow-hidden">
          <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Profil mentor configuré</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Bonjour {user.first_name}, votre profil mentor est prêt !
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl">
              Vous avez déjà configuré votre profil mentor. Vous pouvez postuler directement aux missions ouvertes avec confirmation.
            </p>
          </div>
          <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
        </section>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-6">
          {targetMission ? (
            <div className="bg-white rounded-3xl border border-[#0E7C86]/30 p-6 sm:p-8 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                  <Sparkles className="w-3.5 h-3.5" /> Candidature directe
                </span>
                <Link
                  to={`/missions/${targetMission.id}`}
                  className="text-xs text-[#0A6B74] hover:underline inline-flex items-center gap-1 font-bold"
                >
                  Voir la fiche <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                  {targetMission.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {targetMission.description || targetMission.presentation_full}
                </p>
              </div>

              {alreadyApplied ? (
                <div className="p-4 rounded-2xl bg-[#FFB627]/15 border border-[#FFB627] text-[#12355B] text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>
                    Vous avez déjà postulé à cette mission (statut :{' '}
                    <strong>{alreadyApplied.status_display || alreadyApplied.status}</strong>).
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="px-4 py-2 rounded-full bg-[#12355B] text-white font-bold text-xs shrink-0 cursor-pointer"
                  >
                    Mon espace
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowApplyModal(true)}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md transition-all cursor-pointer"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Postuler directement avec confirmation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-lg mx-auto">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#12355B]">
                  Votre profil mentor est déjà actif
                </h2>
                <p className="text-sm text-slate-600">
                  Parcourez les missions ouvertes pour postuler en un clic ou mettez à jour vos préférences de mentorat.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
                <Link
                  to="/missions"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md transition-all"
                >
                  <span>Voir les missions</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/configurer-profil"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-sm transition-all"
                >
                  <span>Modifier mon profil mentor</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        <MissionApplyConfirmModal
          mission={targetMission}
          isOpen={showApplyModal}
          onClose={() => setShowApplyModal(false)}
          onApplied={(_, app) => setAlreadyApplied(app)}
        />
      </div>
    );
  }

  return (
    <div className="bg-[#F7F5F0] pb-16">
      {/* 1. En-tête éditorial pleine largeur avec repères et parcours en 4 étapes */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-14 sm:pb-16 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FFB627]">
                Inscription rapide &bull; Moins d&apos;une minute
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight leading-tight">
                Devenir mentor bénévole
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                Créez d&apos;abord votre compte avec votre nom, prénom, adresse e-mail et mot de passe. Après vérification de votre e-mail, vous configurerez votre profil mentor pour postuler aux missions.
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-wrap lg:flex-col gap-2 lg:items-end text-xs">
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-slate-100 font-medium">
                <Clock className="w-3.5 h-3.5 text-[#FFB627]" />
                1h à 2h par semaine selon vos créneaux
              </span>
              <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-slate-100 font-medium">
                <Award className="w-3.5 h-3.5 text-[#5EEAD4]" />
                Attestation officielle PDF incluse
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/15">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-3">
              Votre parcours en 4 étapes
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {TIMELINE_STEPS.map((step) => (
                <div
                  key={step.num}
                  className={`rounded-2xl p-3.5 border transition-colors ${
                    step.num === 1
                      ? 'bg-white/15 border-[#FFB627]/60'
                      : 'bg-white/[0.07] border-white/15'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-5 h-5 rounded-full bg-[#FFB627] text-[#12355B] text-[11px] font-extrabold flex items-center justify-center shrink-0">
                      {step.num}
                    </span>
                    <span className="font-display text-xs sm:text-sm font-bold text-white truncate">
                      {step.title}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-200 leading-snug">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Corps structuré en 2 colonnes : Formulaire d'inscription + Cadre d'engagement */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Colonne principale : Formulaire */}
          <div className="lg:col-span-7 space-y-5">
            {targetMission && (
              <div className="bg-white rounded-3xl border border-[#0E7C86]/30 p-5 sm:p-6 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                    <Sparkles className="w-3.5 h-3.5" /> Mission sélectionnée
                  </span>
                  <Link
                    to={`/missions/${targetMission.id}`}
                    className="text-xs text-[#0A6B74] hover:underline inline-flex items-center gap-1 font-bold"
                  >
                    Voir la fiche <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B]">
                    {targetMission.title}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Pour postuler à cette mission, inscrivez-vous ci-dessous (ou connectez-vous si vous avez déjà un compte) puis finalisez votre profil mentor.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <section className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-[0_22px_50px_-24px_rgba(18,53,91,0.16)] space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center shrink-0">
                      <UserIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                        Créer votre compte mentor
                      </h2>
                      <p className="text-xs text-slate-600">
                        Nom, prénom, e-mail et mot de passe uniquement pour démarrer.
                      </p>
                    </div>
                  </div>

                  <Link
                    to={loginRedirectUrl}
                    className="inline-flex items-center justify-center px-4 py-2 rounded-full border border-slate-200 hover:border-[#0E7C86] hover:bg-[#EAF7F8] text-[#12355B] font-bold text-xs shrink-0 transition-colors"
                  >
                    Déjà inscrit ? Se connecter
                  </Link>
                </div>

                {globalError && (
                  <div
                    role="alert"
                    className="p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-medium"
                  >
                    <div className="flex items-center gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F]" />
                      <span>{globalError}</span>
                    </div>
                    {(globalError.includes('connecter') || globalError.includes('déjà associée')) && (
                      <Link
                        to={loginRedirectUrl}
                        className="px-4 py-1.5 rounded-full bg-[#12355B] text-white font-bold text-xs shrink-0 text-center"
                      >
                        Se connecter
                      </Link>
                    )}
                  </div>
                )}

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div id="field-last_name">
                      <label htmlFor="vol-last-name" className={labelCls}>
                        Nom *
                      </label>
                      <input
                        id="vol-last-name"
                        type="text"
                        required
                        placeholder="Ex : Ali"
                        value={form.last_name}
                        onChange={(e) => setField('last_name', e.target.value)}
                        className={inputCls(!!fieldErrors.last_name)}
                      />
                      {fieldErrors.last_name && (
                        <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                          {fieldErrors.last_name}
                        </p>
                      )}
                    </div>

                    <div id="field-first_name">
                      <label htmlFor="vol-first-name" className={labelCls}>
                        Prénom *
                      </label>
                      <input
                        id="vol-first-name"
                        type="text"
                        required
                        placeholder="Ex : Mohamed"
                        value={form.first_name}
                        onChange={(e) => setField('first_name', e.target.value)}
                        className={inputCls(!!fieldErrors.first_name)}
                      />
                      {fieldErrors.first_name && (
                        <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                          {fieldErrors.first_name}
                        </p>
                      )}
                    </div>
                  </div>

                  <div id="field-email">
                    <label htmlFor="vol-email" className={labelCls}>
                      Adresse e-mail *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="vol-email"
                        type="email"
                        required
                        placeholder="Ex : mohamed.ali@email.com"
                        value={form.email}
                        onChange={(e) => setField('email', e.target.value)}
                        className={inputCls(!!fieldErrors.email) + ' pl-10'}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div id="field-password">
                    <label htmlFor="vol-password" className={labelCls}>
                      Mot de passe (6 caractères min.) *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="vol-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Au moins 6 caractères"
                        value={form.password}
                        onChange={(e) => setField('password', e.target.value)}
                        className={inputCls(!!fieldErrors.password) + ' pl-10 pr-11'}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Masquer' : 'Afficher'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#12355B] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 space-y-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-4 px-6 rounded-full bg-[#FFB627] hover:bg-[#F0A412] disabled:opacity-50 text-[#12355B] font-bold text-sm sm:text-base shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-[#12355B]/30 border-t-[#12355B] rounded-full animate-spin" />
                        <span>Création du compte en cours…</span>
                      </>
                    ) : (
                      <>
                        <HeartHandshake className="w-5 h-5" />
                        <span>Créer mon compte mentor</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                    <span>Validation par e-mail immédiate &bull; Charte éthique signée à l&apos;étape 3</span>
                  </p>
                </div>
              </section>
            </form>
          </div>

          {/* Colonne repères humains & engagement */}
          <aside className="lg:col-span-5 space-y-5">
            <Reveal variant="up">
              <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm">
                <div className="h-44 sm:h-48 w-full overflow-hidden relative bg-[#12355B]">
                  <img
                    src="/images/mentors-community.jpg"
                    alt="Mentors bénévoles JeMentore"
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0D2744]/85 via-[#0D2744]/25 to-transparent" />
                  <div className="absolute bottom-3.5 left-4 right-4 text-white">
                    <p className="font-serif text-base font-semibold leading-snug">
                      « Transmettre sa méthode, c&apos;est ouvrir un horizon durable à un élève. »
                    </p>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  <h3 className="font-display font-bold text-base text-[#12355B]">
                    Votre rôle de mentor en pratique
                  </h3>
                  <ul className="space-y-3 text-xs sm:text-sm text-slate-700">
                    <li className="flex items-start gap-2.5">
                      <BookOpen className="w-4 h-4 text-[#0E7C86] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#12355B]">Souplesse réelle :</strong> intervenez en ligne ou en présentiel dans la matière de votre choix.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#12355B]">Suivi encadré :</strong> carnet de liaison sécurisé avec les parents et la coordination pédagogique.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Award className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-[#12355B]">Reconnaissance officielle :</strong> téléchargez votre attestation d&apos;heures de bénévolat en PDF.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>
            </Reveal>

            <Reveal variant="up">
              <div className="bg-white rounded-3xl border border-slate-200/90 p-6 space-y-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center shrink-0">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display font-bold text-sm sm:text-base text-[#12355B]">
                      Une question avant de vous engager ?
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Notre équipe répond à vos questions sur le tutorat, les horaires ou le fonctionnement des séances.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    to="/contact"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Nous contacter</span>
                  </Link>
                  <Link
                    to="/charte-ethique"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 hover:border-[#0E7C86] text-[#12355B] text-xs font-bold transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>Lire la charte éthique</span>
                  </Link>
                </div>
              </div>
            </Reveal>
          </aside>
        </div>
      </div>
    </div>
  );
};
