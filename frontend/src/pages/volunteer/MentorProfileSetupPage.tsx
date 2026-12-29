import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link, Navigate } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { Subject, PublicMission, VolunteerProfile, DEFAULT_SUBJECTS } from '../../types';
import {
  HeartHandshake,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  User as UserIcon,
  BookOpen,
  Sparkles,
  ArrowRight,
  ExternalLink,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { OriginCitySelector } from '../../components/OriginResidenceSelector';
import { Reveal } from '../../components/Reveal';
import { getDeviceId } from '../../utils/device';
import { MissionApplyConfirmModal } from '../../components/MissionApplyConfirmModal';

const COMMON_LANGUAGES = ['Français', 'Shicomori', 'Arabe', 'Anglais', 'Malgache'];
const PENDING_MISSION_KEY = 'pending_mentor_mission_id';

type FieldErrors = Record<string, string>;

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';
const inputCls = (hasError?: boolean, disabled?: boolean) =>
  `w-full text-sm px-4 py-3 rounded-xl border transition-colors focus:outline-none focus:ring-2 ${
    disabled
      ? 'bg-slate-100 text-slate-500 border-slate-200 cursor-not-allowed'
      : hasError
      ? 'bg-white text-[#12355B] placeholder-slate-400 border-[#F26B4F] focus:border-[#F26B4F] focus:ring-[#F26B4F]/20'
      : 'bg-white text-[#12355B] placeholder-slate-400 border-slate-200 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

export const MentorProfileSetupPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const urlMissionId = searchParams.get('mission');
  const savedMissionId =
    typeof window !== 'undefined' ? localStorage.getItem(PENDING_MISSION_KEY) : null;
  const effectiveMissionId = urlMissionId || savedMissionId;

  const { user, isAuthenticated, isLoading, updateUser } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [targetMission, setTargetMission] = useState<PublicMission | null>(null);
  const [alreadyApplied, setAlreadyApplied] = useState<{
    id: number;
    status_display?: string;
    status: string;
  } | null>(null);

  const [isSuccess, setIsSuccess] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendMsg, setResendMsg] = useState('');

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    gender: 'UNSPECIFIED' as 'UNSPECIFIED' | 'FEMALE' | 'MALE',
    phone: '',
    island: 'NGAZIDJA',
    city: '',
    origin_city: null as number | null,
    levels_can_teach: 'TOUS' as 'PRIMAIRE' | 'COLLEGE' | 'LYCEE' | 'TOUS',
    selected_subjects: [] as number[],
    languages: 'Français, Shicomori',
    profession_or_studies: '',
    experience: '',
    availabilities: '',
    hours_per_week: 2,
    charter_accepted: false,
  });

  const setField = (field: string, value: any) => {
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
    apiClient
      .get('/pedagogy/subjects/')
      .then((res) => {
        const fetched = extractResults<Subject>(res.data);
        if (fetched && fetched.length > 0) {
          setSubjects((prev) => {
            const map = new Map<number, Subject>();
            prev.forEach((s) => map.set(s.id, s));
            fetched.forEach((s) => map.set(s.id, s));
            return Array.from(map.values());
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (effectiveMissionId) {
      apiClient
        .get<PublicMission>(`/volunteering/missions/${effectiveMissionId}/`)
        .then((res) => {
          setTargetMission(res.data);
          if (res.data.subject) {
            setSubjects((prev) => {
              if (!prev.some((s) => s.id === res.data.subject)) {
                return [
                  ...prev,
                  {
                    id: res.data.subject,
                    name: res.data.subject_name || 'Matière ciblée',
                    category: 'Mission',
                    is_active: true,
                  },
                ];
              }
              return prev;
            });
            setForm((prev) =>
              prev.selected_subjects.includes(res.data.subject)
                ? prev
                : { ...prev, selected_subjects: [...prev.selected_subjects, res.data.subject] }
            );
          }
        })
        .catch(() => {});
    }
  }, [effectiveMissionId]);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      first_name: prev.first_name || user.first_name || '',
      last_name: prev.last_name || user.last_name || '',
      gender: (prev.gender !== 'UNSPECIFIED' ? prev.gender : user.gender) || 'UNSPECIFIED',
      phone: prev.phone || user.phone || '',
      island: prev.island || user.island || 'NGAZIDJA',
      city: prev.city || user.city || '',
      charter_accepted: user.safeguarding_signed ? true : prev.charter_accepted,
    }));

    apiClient
      .get<VolunteerProfile>('/volunteering/profile/me/')
      .then((res) => {
        const prof = res.data;
        if (prof) {
          setForm((prev) => ({
            ...prev,
            selected_subjects:
              prev.selected_subjects.length > 0 ? prev.selected_subjects : prof.subjects || [],
            levels_can_teach: (prof.levels_can_teach as any) || prev.levels_can_teach,
            languages: prof.languages || prev.languages,
            profession_or_studies: prof.profession_or_studies || prev.profession_or_studies,
            experience: prof.experience || prev.experience,
            availabilities: prof.availabilities || prev.availabilities,
            hours_per_week: prof.hours_per_week || prev.hours_per_week,
          }));
        }
      })
      .catch(() => {});

    if (effectiveMissionId) {
      apiClient
        .get<any[]>(`/volunteering/applications/?mission_id=${effectiveMissionId}`)
        .then((res) => {
          const apps = extractResults<{
            id: number;
            mission: number;
            status_display?: string;
            status: string;
          }>(res.data);
          const existing = apps.find((a) => a.mission === parseInt(effectiveMissionId, 10));
          if (existing) setAlreadyApplied(existing);
        })
        .catch(() => {});
    }
  }, [user?.id, effectiveMissionId]);

  if (isLoading) {
    return (
      <div>
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600 text-sm">
          <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
          <span>Chargement de votre profil mentor...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to={`/devenir-benevole${effectiveMissionId ? `?mission=${effectiveMissionId}` : ''}`}
        replace
      />
    );
  }

  const handleResendConfirmation = async () => {
    setResendingEmail(true);
    setResendMsg('');
    try {
      const res = await apiClient.post('/auth/resend-confirmation/', {
        email: user.email,
        device_id: getDeviceId(),
      });
      setResendMsg(res.data?.detail || 'Un nouveau lien vient de vous être envoyé.');
    } catch (err: any) {
      setResendMsg(formatApiError(err, "Impossible d'envoyer un nouveau lien."));
    } finally {
      setResendingEmail(false);
    }
  };

  if (!user.email_verified) {
    return (
      <div>
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-14 bg-[#F7FAFC]">
          <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-lg">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-7 sm:p-9 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center mx-auto">
                <Mail className="w-8 h-8" />
              </div>
              <h1 className="font-display text-2xl font-bold text-[#12355B]">
                Confirmez d&apos;abord votre adresse e-mail
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Un lien de confirmation a été envoyé à <strong>{user.email}</strong>. Cliquez sur ce lien pour activer votre compte et configurer votre profil mentor.
              </p>
              <button
                type="button"
                onClick={handleResendConfirmation}
                disabled={resendingEmail}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] disabled:opacity-50 text-white font-bold text-xs sm:text-sm cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${resendingEmail ? 'animate-spin' : ''}`} />
                <span>{resendingEmail ? 'Envoi...' : "Renvoyer l'e-mail de confirmation"}</span>
              </button>
              {resendMsg && (
                <p className="text-xs text-[#0A6B74] bg-[#EAF7F8] border border-[#0E7C86]/25 rounded-xl p-3">
                  {resendMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const toggleSubject = (subjectId: number) => {
    const exists = form.selected_subjects.includes(subjectId);
    setField(
      'selected_subjects',
      exists
        ? form.selected_subjects.filter((id) => id !== subjectId)
        : [...form.selected_subjects, subjectId]
    );
  };

  const handleToggleLanguage = (lang: string) => {
    const current = form.languages
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const updated = current.includes(lang) ? current.filter((l) => l !== lang) : [...current, lang];
    setField('languages', updated.join(', '));
  };

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};

    if (!form.first_name.trim()) errors.first_name = 'Veuillez indiquer votre prénom.';
    if (!form.last_name.trim()) errors.last_name = 'Veuillez indiquer votre nom.';
    if (!form.phone.trim()) {
      errors.phone = 'Veuillez indiquer un numéro de téléphone ou WhatsApp.';
    }
    if (!form.city.trim()) {
      errors.city = 'Veuillez préciser votre ville ou commune.';
    }
    if (form.selected_subjects.length === 0) {
      errors.selected_subjects = "Veuillez sélectionner au moins une matière d'accompagnement.";
    }
    if (!form.availabilities.trim()) {
      errors.availabilities =
        'Veuillez renseigner vos créneaux de disponibilité (ex : Samedi matin, Mercredi soir).';
    }
    if (!form.charter_accepted) {
      errors.charter_accepted =
        'Vous devez accepter la Charte éthique et de protection des mineurs pour finaliser votre profil.';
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
      const updatePayload: Record<string, any> = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        gender: form.gender,
        phone: form.phone.trim(),
        island: form.island,
        city: form.city.trim(),
      };
      if (!['VOLUNTEER', 'COORDINATOR', 'ADMIN', 'SAFEGUARDING_OFFICER'].includes(user.role)) {
        updatePayload.role = 'VOLUNTEER';
      }
      await apiClient.patch('/auth/me/', updatePayload);

      try {
        await apiClient.post('/auth/sign-safeguarding/');
      } catch {
        // Déjà signée
      }

      await apiClient.put('/volunteering/profile/me/', {
        subjects_ids: form.selected_subjects,
        levels_can_teach: form.levels_can_teach,
        languages: form.languages.trim() || 'Français, Shicomori',
        profession_or_studies: form.profession_or_studies.trim(),
        experience: form.experience.trim(),
        availabilities: form.availabilities.trim(),
        hours_per_week: form.hours_per_week,
        ...(form.origin_city ? { origin_city: form.origin_city } : {}),
      });

      const meRes = await apiClient.get('/auth/me/');
      updateUser(meRes.data);
      localStorage.removeItem(PENDING_MISSION_KEY);

      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setGlobalError(
        formatApiError(
          err,
          "Erreur lors de la sauvegarde de votre profil mentor. Veuillez vérifier les informations saisies."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div>
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-14 bg-[#F7FAFC]">
          <div className="jm-hero-scale max-w-lg w-full bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-[0_24px_60px_-20px_rgba(18,53,91,0.18)]">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-7 sm:p-9 text-center space-y-6">
              <div className="relative mx-auto w-20 h-20">
                <div className="w-20 h-20 rounded-full bg-[#FFB627] flex items-center justify-center shadow-lg">
                  <CheckCircle2 className="w-10 h-10 text-[#12355B]" />
                </div>
                <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#0E7C86] border-2 border-white flex items-center justify-center">
                  <Sparkles className="w-3.5 h-3.5 text-white" />
                </div>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                  Profil mentor configuré !
                </h1>
                <p className="text-slate-600 text-sm leading-relaxed">
                  Votre profil est désormais complet. Vous pouvez postuler directement aux missions ouvertes avec confirmation immédiate ou accéder à votre espace mentor.
                </p>
              </div>

              {targetMission && (
                <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-[#0E7C86]/30 text-left space-y-3">
                  <div>
                    <span className="font-bold text-[#0A6B74] uppercase tracking-wider text-[10px]">
                      Mission sélectionnée
                    </span>
                    <div className="text-sm font-bold text-[#12355B] mt-0.5">
                      {targetMission.title}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {targetMission.island} &bull; {targetMission.subject_name} &bull;{' '}
                      {targetMission.format_display}
                    </div>
                  </div>
                  {alreadyApplied ? (
                    <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                      Vous avez déjà postulé à cette mission ({alreadyApplied.status_display || alreadyApplied.status}).
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowApplyModal(true)}
                      className="jm-btn-shine w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
                    >
                      <HeartHandshake className="w-4 h-4" />
                      <span>Postuler directement à cette mission</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  to="/missions"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md transition-all"
                >
                  <span>Voir les missions</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-sm transition-all cursor-pointer"
                >
                  <span>Mon espace mentor</span>
                </button>
              </div>
            </div>
          </div>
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

  const currentLanguagesList = form.languages
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="bg-[#F7FAFC] pb-16">
      <section className="bg-[#12355B] text-white border-b-2 border-[#0E7C86]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-12 space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FFB627]">
            Adresse e-mail vérifiée &bull; Configuration du profil
          </p>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            {user.mentor_profile_completed
              ? 'Mettre à jour votre profil mentor'
              : `Bienvenue ${user.first_name || ''} ! Configurez votre profil mentor`}
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Renseignez vos coordonnées, vos matières et vos disponibilités. Une fois votre profil configuré, vous pourrez postuler en un clic à n&apos;importe quelle mission.
          </p>
        </div>
      </section>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 space-y-6 relative z-10">
        {targetMission && (
          <div className="bg-white rounded-3xl border border-[#0E7C86]/30 p-5 sm:p-6 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                <Sparkles className="w-3.5 h-3.5" /> Mission en attente de candidature
              </span>
              <Link
                to={`/missions/${targetMission.id}`}
                className="text-xs text-[#0A6B74] hover:underline inline-flex items-center gap-1 font-bold"
              >
                Voir la fiche <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
            <h2 className="font-display text-base font-bold text-[#12355B]">
              {targetMission.title}
            </h2>
            <p className="text-xs text-slate-600">
              Finalisez votre profil ci-dessous pour pouvoir postuler directement à cette mission.
            </p>
          </div>
        )}

        {globalError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-sm flex items-center gap-2.5 font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F]" />
            <span>{globalError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <Reveal variant="up">
            <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#12355B]">
                    1. Vos coordonnées et localisation
                  </h2>
                  <p className="text-xs text-slate-600">
                    Connecté en tant que <strong>{user.email}</strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div id="field-first_name">
                  <label htmlFor="setup-first-name" className={labelCls}>
                    Prénom *
                  </label>
                  <input
                    id="setup-first-name"
                    type="text"
                    required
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

                <div id="field-last_name">
                  <label htmlFor="setup-last-name" className={labelCls}>
                    Nom *
                  </label>
                  <input
                    id="setup-last-name"
                    type="text"
                    required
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
              </div>

              <div>
                <label className={labelCls}>
                  Profil standard (pour votre avatar si vous n&apos;ajoutez pas de photo)
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { value: 'FEMALE', label: 'Femme', img: '/images/avatar-female.svg' },
                    { value: 'MALE', label: 'Homme', img: '/images/avatar-male.svg' },
                    { value: 'UNSPECIFIED', label: 'Non précisé', img: '/images/avatar-neutral.svg' },
                  ].map((opt) => {
                    const active = form.gender === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setField('gender', opt.value)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#0E7C86] bg-[#EAF7F8] ring-2 ring-[#0E7C86]/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <img
                          src={opt.img}
                          alt={opt.label}
                          className="w-8 h-8 rounded-full object-cover shrink-0 bg-white border border-slate-200"
                        />
                        <span className="text-xs font-bold text-[#12355B]">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div id="field-phone">
                <label htmlFor="setup-phone" className={labelCls}>
                  Téléphone ou WhatsApp *
                </label>
                <input
                  id="setup-phone"
                  type="tel"
                  required
                  placeholder="+269 ... ou +33 ..."
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  className={inputCls(!!fieldErrors.phone)}
                />
                {fieldErrors.phone && (
                  <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div
                className="rounded-2xl p-4 sm:p-5 space-y-3.5"
                style={{
                  backgroundColor: 'var(--jm-surface)',
                  border: '1px solid var(--jm-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--jm-border)' }}>
                  <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--jm-text)' }}>
                    Résidence actuelle
                  </span>
                  <span className="text-[11px] jm-apple-muted">
                    Où vous résidez actuellement (Comores ou diaspora)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setup-island" className={labelCls}>
                      Localisation / Île (résidence actuelle) *
                    </label>
                    <select
                      id="setup-island"
                      value={form.island}
                      onChange={(e) => setField('island', e.target.value)}
                      className="w-full jm-apple-input text-sm px-4 py-3"
                    >
                      <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                      <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                      <option value="MWALI">Mohéli (Mwali)</option>
                      <option value="FRANCE">France / Diaspora</option>
                      <option value="AUTRE">Autre pays</option>
                    </select>
                  </div>

                  <div id="field-city">
                    <label htmlFor="setup-city" className={labelCls}>
                      Ville / Commune (résidence actuelle) *
                    </label>
                    <input
                      id="setup-city"
                      type="text"
                      required
                      placeholder="Ex : Moroni, Mutsamudu, Paris…"
                      value={form.city}
                      onChange={(e) => setField('city', e.target.value)}
                      className={inputCls(!!fieldErrors.city)}
                    />
                    {fieldErrors.city && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.city}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <OriginCitySelector
                originCityId={form.origin_city}
                onChangeOriginCity={(id) => setField('origin_city', id)}
                label="Île et ville d'origine (Comores)"
              />

              <div>
                <label htmlFor="setup-profession" className={labelCls}>
                  Profession ou domaine d’études{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="setup-profession"
                  type="text"
                  placeholder="Ex : Enseignant, Étudiant en Sciences, Ingénieur, Retraité…"
                  value={form.profession_or_studies}
                  onChange={(e) => setField('profession_or_studies', e.target.value)}
                  className={inputCls(false)}
                />
              </div>

              <div>
                <label htmlFor="setup-languages" className={labelCls}>
                  Langues parlées{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="setup-languages"
                  type="text"
                  placeholder="Ex : Français, Shicomori, Arabe…"
                  value={form.languages}
                  onChange={(e) => setField('languages', e.target.value)}
                  className={inputCls(false)}
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {COMMON_LANGUAGES.map((lang) => {
                    const active = currentLanguagesList.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => handleToggleLanguage(lang)}
                        className={`text-xs px-3 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                            : 'bg-[#F7FAFC] text-[#12355B] border-slate-200 hover:border-[#0E7C86]'
                        }`}
                      >
                        {active ? `✓ ${lang}` : `+ ${lang}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </Reveal>

          <Reveal variant="up">
            <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#FFB627]/25 text-[#12355B] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#12355B]">
                    2. Matières &amp; disponibilités
                  </h2>
                  <p className="text-xs text-slate-600">
                    Pour vous proposer des missions et un binôme adaptés à votre emploi du temps.
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div id="field-selected_subjects">
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <span className={labelCls + ' mb-0'}>
                      Matières que vous souhaitez accompagner *
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      {form.selected_subjects.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setField('selected_subjects', [])}
                          className="text-slate-500 hover:text-[#D95338] underline cursor-pointer"
                        >
                          Effacer
                        </button>
                      )}
                      {form.selected_subjects.length < subjects.length && (
                        <button
                          type="button"
                          onClick={() =>
                            setField(
                              'selected_subjects',
                              subjects.map((s) => s.id)
                            )
                          }
                          className="text-[#0A6B74] font-semibold hover:underline cursor-pointer"
                        >
                          Tout sélectionner
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {subjects.map((s) => {
                      const selected = form.selected_subjects.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSubject(s.id)}
                          className={`px-4 py-2 rounded-full text-xs font-bold border-2 transition-all cursor-pointer ${
                            selected
                              ? 'bg-[#0E7C86] text-white border-[#0E7C86]'
                              : 'bg-[#F7FAFC] text-[#12355B] border-slate-200 hover:border-[#0E7C86]'
                          }`}
                        >
                          {selected && <CheckCircle2 className="w-3.5 h-3.5 inline mr-1.5" />}
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.selected_subjects && (
                    <p className="mt-2 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.selected_subjects}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="setup-levels" className={labelCls}>
                      Niveaux scolaires souhaités *
                    </label>
                    <select
                      id="setup-levels"
                      value={form.levels_can_teach}
                      onChange={(e) => setField('levels_can_teach', e.target.value)}
                      className={inputCls(false)}
                    >
                      <option value="TOUS">Tous niveaux (Primaire, Collège, Lycée)</option>
                      <option value="PRIMAIRE">Primaire uniquement (CP à CM2)</option>
                      <option value="COLLEGE">Collège uniquement (6ème à 3ème)</option>
                      <option value="LYCEE">Lycée uniquement (2nde à Terminale)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="setup-hours" className={labelCls}>
                      Engagement hebdomadaire *
                    </label>
                    <select
                      id="setup-hours"
                      value={form.hours_per_week}
                      onChange={(e) => setField('hours_per_week', parseInt(e.target.value, 10))}
                      className={inputCls(false)}
                    >
                      <option value={1}>1 heure par semaine</option>
                      <option value={2}>2 heures par semaine (recommandé)</option>
                      <option value={3}>3 heures par semaine</option>
                      <option value={4}>4 heures ou plus par semaine</option>
                    </select>
                  </div>
                </div>

                <div id="field-availabilities">
                  <label htmlFor="setup-availabilities" className={labelCls}>
                    Vos créneaux de disponibilité *
                  </label>
                  <input
                    id="setup-availabilities"
                    type="text"
                    required
                    placeholder="Ex : Samedi matin, Mercredi après-midi, Dimanche soir"
                    value={form.availabilities}
                    onChange={(e) => setField('availabilities', e.target.value)}
                    className={inputCls(!!fieldErrors.availabilities)}
                  />
                  {fieldErrors.availabilities && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.availabilities}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="setup-experience" className={labelCls}>
                    Parcours &amp; expérience{' '}
                    <span className="font-normal text-slate-500">(facultatif)</span>
                  </label>
                  <textarea
                    id="setup-experience"
                    rows={3}
                    placeholder="Ex : Étudiant en Licence de Mathématiques, enseignant, soutien scolaire déjà réalisé…"
                    value={form.experience}
                    onChange={(e) => setField('experience', e.target.value)}
                    className={inputCls(false) + ' resize-none'}
                  />
                </div>
              </div>
            </section>
          </Reveal>

          <Reveal variant="scale">
            <section
              id="field-charter_accepted"
              className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#F26B4F] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#12355B]">
                    3. Charte éthique et protection des mineurs
                  </h2>
                  <p className="text-xs text-slate-600">
                    Engagement obligatoire pour tout accompagnement bénévole.
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 space-y-3">
                <p className="text-xs text-[#12355B] leading-relaxed">
                  Je m’engage sur l’honneur à respecter la dignité, l’intégrité morale et physique de chaque élève, à tenir à jour le carnet de suivi après chaque séance et à respecter notre{' '}
                  <Link to="/charte-ethique" className="text-[#0A6B74] font-bold underline">
                    charte éthique et de protection des mineurs
                  </Link>{' '}
                  ainsi que notre{' '}
                  <Link to="/charte-ethique" className="text-[#0A6B74] font-bold underline">
                    politique de confidentialité
                  </Link>
                  .
                </p>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    id="setup-charter"
                    checked={form.charter_accepted}
                    onChange={(e) => setField('charter_accepted', e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0E7C86] focus:ring-[#0E7C86]"
                  />
                  <span className="text-xs sm:text-sm font-bold text-[#12355B] leading-snug">
                    J’ai lu et j’accepte sans réserve la charte éthique et de protection des mineurs. *
                  </span>
                </label>

                {fieldErrors.charter_accepted && (
                  <p className="text-xs font-semibold text-[#D95338]" role="alert">
                    {fieldErrors.charter_accepted}
                  </p>
                )}
              </div>
            </section>
          </Reveal>

          <button
            type="submit"
            disabled={submitting}
            className="jm-btn-shine w-full py-4 px-6 rounded-full bg-[#FFB627] hover:bg-[#F0A412] disabled:opacity-50 text-[#12355B] font-bold text-sm sm:text-base shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-[#12355B]/30 border-t-[#12355B] rounded-full animate-spin" />
                <span>Enregistrement en cours…</span>
              </>
            ) : (
              <>
                <HeartHandshake className="w-5 h-5" />
                <span>Enregistrer et finaliser mon profil mentor</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default MentorProfileSetupPage;
