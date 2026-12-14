import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { Subject, PublicMission, VolunteerProfile, DEFAULT_SUBJECTS } from '../../types';
import {
  HeartHandshake,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  User as UserIcon,
  Eye,
  EyeOff,
  BookOpen,
  Sparkles,
  ArrowRight,
  LogOut,
  ExternalLink,
  HelpCircle,
  Mail,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Reveal } from '../../components/Reveal';

const COMMON_LANGUAGES = ['Français', 'Shicomori', 'Arabe', 'Anglais', 'Malgache'];

const TIMELINE_STEPS = [
  { num: 1, title: 'Candidature', desc: 'Coordonnées, matières & créneaux' },
  { num: 2, title: 'Charte éthique', desc: 'Engagement protection des mineurs' },
  { num: 3, title: 'Échange', desc: 'Accueil et validation par l’équipe' },
  { num: 4, title: 'Binôme actif', desc: 'Mise en relation & carnet de suivi' },
];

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

export const ApplyVolunteerPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get('mission');
  const { user, login, logout, updateUser } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [targetMission, setTargetMission] = useState<PublicMission | null>(null);
  const [alreadyApplied, setAlreadyApplied] = useState<{
    id: number;
    status_display?: string;
    status: string;
  } | null>(null);

  const [isSuccess, setIsSuccess] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    phone: '',
    island: 'NGAZIDJA',
    city: '',
    levels_can_teach: 'TOUS' as 'PRIMAIRE' | 'COLLEGE' | 'LYCEE' | 'TOUS',
    selected_subjects: [] as number[],
    languages: 'Français, Shicomori',
    profession_or_studies: '',
    experience: '',
    availabilities: '',
    hours_per_week: 2,
    mission_motivation: '',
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
    if (missionId) {
      apiClient
        .get<PublicMission>(`/volunteering/missions/${missionId}/`)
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
  }, [missionId]);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        first_name: prev.first_name || user.first_name || '',
        last_name: prev.last_name || user.last_name || '',
        email: user.email || '',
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

      if (missionId) {
        apiClient
          .get<any[]>('/volunteering/applications/')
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
    }
  }, [user, missionId]);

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
    if (!user) {
      if (!form.email.trim() || !form.email.includes('@')) {
        errors.email = 'Veuillez saisir une adresse e-mail valide.';
      }
      if (form.password.length < 6) {
        errors.password = 'Votre mot de passe doit comporter au moins 6 caractères.';
      }
    }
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
        'Vous devez accepter la Charte éthique et de protection des mineurs pour devenir bénévole.';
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
      if (!user) {
        const emailTrimmed = form.email.trim().toLowerCase();
        await apiClient.post('/auth/register/', {
          username: emailTrimmed.split('@')[0] + '_' + Math.floor(Math.random() * 1000),
          email: emailTrimmed,
          password: form.password,
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          role: 'VOLUNTEER',
          phone: form.phone.trim(),
          island: form.island,
          city: form.city.trim(),
        });

        const loginRes = await apiClient.post('/auth/login/', {
          email: emailTrimmed,
          password: form.password,
        });
        login(loginRes.data);
      } else {
        const updatePayload: Record<string, any> = {
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          phone: form.phone.trim(),
          island: form.island,
          city: form.city.trim(),
        };
        if (!['VOLUNTEER', 'COORDINATOR', 'ADMIN', 'SAFEGUARDING_OFFICER'].includes(user.role)) {
          updatePayload.role = 'VOLUNTEER';
        }
        try {
          const userRes = await apiClient.patch('/auth/me/', updatePayload);
          updateUser(userRes.data);
        } catch {
          // Non bloquant
        }
      }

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
      });

      if (missionId && !alreadyApplied) {
        try {
          await apiClient.post('/volunteering/applications/', {
            mission: parseInt(missionId, 10),
            motivation:
              form.mission_motivation.trim() ||
              form.experience.trim() ||
              'Très motivé pour accompagner cet élève sur cette mission.',
          });
        } catch {
          // Candidature déjà existante
        }
      }

      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setGlobalError(
        formatApiError(
          err,
          "Erreur lors de l'enregistrement de votre candidature. Veuillez vérifier les informations saisies."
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
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-14">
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
                Candidature enregistrée !
              </h1>
              <p className="text-slate-600 text-sm leading-relaxed">
                Merci pour votre engagement solidaire auprès des élèves. Votre dossier a bien été transmis à l’équipe de coordination.
              </p>
            </div>

            {targetMission && (
              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 text-left text-xs space-y-1">
                <span className="font-bold text-[#0A6B74] uppercase tracking-wider text-[10px]">
                  Mission sollicitée
                </span>
                <div className="text-sm font-bold text-[#12355B]">{targetMission.title}</div>
                <div className="text-slate-600">
                  {targetMission.island} &bull; {targetMission.subject_name} &bull;{' '}
                  {targetMission.format_display}
                </div>
              </div>
            )}

            <div className="bg-[#0E7C86]/10 border border-[#0E7C86]/25 rounded-2xl p-4 text-left space-y-2.5">
              <p className="text-xs font-bold text-[#12355B]">Prochaines étapes :</p>
              <ul className="text-xs text-slate-700 space-y-1.5">
                <li>1. Examen de votre profil par la coordination sous 48h à 72h.</li>
                <li>2. Court échange d’accueil par téléphone ou WhatsApp.</li>
                <li>3. Mise en relation avec votre élève et accès à votre carnet de suivi.</li>
              </ul>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md transition-all cursor-pointer"
              >
                <span>Mon espace bénévole</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/missions"
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-sm transition-all"
              >
                <span>Voir les missions</span>
              </Link>
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  const currentLanguagesList = form.languages
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const loginRedirectUrl = `/login?redirect=${encodeURIComponent(
    `/devenir-benevole${missionId ? `?mission=${missionId}` : ''}`
  )}`;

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
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627]">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Engagement solidaire &bull; 1h à 2h par semaine</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Devenir mentor bénévole
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Partagez vos connaissances avec un élève aux Comores, en présentiel ou à distance. Tous les champs sont accessibles directement ci-dessous pour finaliser votre candidature en quelques minutes.
          </p>

          <div className="pt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-3">
              Votre parcours en 4 étapes
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TIMELINE_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="bg-white/10 border border-white/15 rounded-2xl p-3"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="w-5 h-5 rounded-full bg-[#FFB627] text-[#12355B] text-[11px] font-extrabold flex items-center justify-center shrink-0">
                      {step.num}
                    </span>
                    <span className="font-display text-xs font-bold text-white truncate">
                      {step.title}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-200 leading-snug">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Formulaire complet en une seule colonne */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 space-y-6 relative z-10">
        {targetMission && (
          <div className="bg-white rounded-3xl border border-[#0E7C86]/30 p-5 sm:p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                <Sparkles className="w-3.5 h-3.5" /> Candidature ciblée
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
              <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                {targetMission.description || targetMission.presentation_full}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-[#12355B] font-medium">
              <span className="px-2.5 py-1 rounded-full bg-[#F7FAFC] border border-slate-200">
                {targetMission.subject_name}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#F7FAFC] border border-slate-200">
                {targetMission.island} {targetMission.city ? `(${targetMission.city})` : ''}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#F7FAFC] border border-slate-200">
                {targetMission.format_display}
              </span>
            </div>

            {alreadyApplied && (
              <div className="p-3 rounded-2xl bg-[#FFB627]/15 border border-[#FFB627] text-[#12355B] text-xs flex items-center justify-between gap-3">
                <span>
                  Vous avez déjà postulé à cette mission (statut :{' '}
                  <strong>{alreadyApplied.status_display || alreadyApplied.status}</strong>).
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="px-3 py-1.5 rounded-full bg-[#12355B] text-white font-bold text-xs shrink-0 cursor-pointer"
                >
                  Mon espace
                </button>
              </div>
            )}
          </div>
        )}

        {user ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#0E7C86] text-white flex items-center justify-center font-bold text-sm shrink-0">
                {(user.first_name || user.username || 'B')[0].toUpperCase()}
              </div>
              <div className="text-xs">
                <p className="font-bold text-[#12355B] text-sm">
                  {user.first_name} {user.last_name}
                </p>
                <p className="text-slate-600">{user.email} &bull; Compte connecté (pré-rempli)</p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold self-start sm:self-center cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Changer de compte</span>
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-700">
            <div className="flex items-center gap-2 font-medium">
              <UserIcon className="w-4 h-4 text-[#0E7C86] shrink-0" />
              <span>Vous avez déjà un compte sur la plateforme ?</span>
            </div>
            <Link
              to={loginRedirectUrl}
              className="px-4 py-2 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white font-bold text-xs shrink-0 text-center transition-colors"
            >
              Se connecter
            </Link>
          </div>
        )}

        {globalError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-medium"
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

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* ── Section 1 : Vos coordonnées ── */}
          <Reveal variant="up">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  1. Vos coordonnées personnelles
                </h2>
                <p className="text-xs text-slate-600">
                  Pour créer ou mettre à jour votre espace mentor et vous contacter.
                </p>
              </div>
            </div>

            <div className="space-y-4">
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

              <div id="field-email">
                <label htmlFor="vol-email" className={labelCls}>
                  Adresse e-mail *
                </label>
                <input
                  id="vol-email"
                  type="email"
                  required
                  disabled={!!user}
                  placeholder="Ex : mohamed.ali@email.com"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  className={inputCls(!!fieldErrors.email, !!user)}
                />
                {fieldErrors.email && (
                  <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {!user && (
                <div id="field-password">
                  <label htmlFor="vol-password" className={labelCls}>
                    Mot de passe de votre espace tuteur (6 caractères min.) *
                  </label>
                  <div className="relative">
                    <input
                      id="vol-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="Au moins 6 caractères"
                      value={form.password}
                      onChange={(e) => setField('password', e.target.value)}
                      className={inputCls(!!fieldErrors.password) + ' pr-11'}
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
              )}

              <div id="field-phone">
                <label htmlFor="vol-phone" className={labelCls}>
                  Téléphone ou WhatsApp *
                </label>
                <input
                  id="vol-phone"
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

              <div>
                <label htmlFor="vol-island" className={labelCls}>
                  Localisation / Île *
                </label>
                <select
                  id="vol-island"
                  value={form.island}
                  onChange={(e) => setField('island', e.target.value)}
                  className={inputCls(false)}
                >
                  <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                  <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                  <option value="MWALI">Mohéli (Mwali)</option>
                  <option value="FRANCE">France (Coordination / Diaspora)</option>
                  <option value="AUTRE">Autre pays</option>
                </select>
              </div>

              <div id="field-city">
                <label htmlFor="vol-city" className={labelCls}>
                  Ville / Commune *
                </label>
                <input
                  id="vol-city"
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

              <div>
                <label htmlFor="vol-profession" className={labelCls}>
                  Profession ou domaine d’études{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="vol-profession"
                  type="text"
                  placeholder="Ex : Enseignant, Étudiant en Sciences, Ingénieur, Retraité…"
                  value={form.profession_or_studies}
                  onChange={(e) => setField('profession_or_studies', e.target.value)}
                  className={inputCls(false)}
                />
              </div>

              <div>
                <label htmlFor="vol-languages" className={labelCls}>
                  Langues parlées{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="vol-languages"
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
            </div>
          </section>
          </Reveal>

          {/* ── Section 2 : Matières & disponibilités ── */}
          <Reveal variant="up">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#FFB627]/25 text-[#12355B] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  2. Matières & disponibilités
                </h2>
                <p className="text-xs text-slate-600">
                  Pour vous proposer un binôme adapté à votre emploi du temps.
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

              <div>
                <label htmlFor="vol-levels" className={labelCls}>
                  Niveaux scolaires souhaités *
                </label>
                <select
                  id="vol-levels"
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
                <label htmlFor="vol-hours" className={labelCls}>
                  Engagement hebdomadaire envisagé *
                </label>
                <select
                  id="vol-hours"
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

              <div id="field-availabilities">
                <label htmlFor="vol-availabilities" className={labelCls}>
                  Vos créneaux de disponibilité *
                </label>
                <input
                  id="vol-availabilities"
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
                <label htmlFor="vol-experience" className={labelCls}>
                  Parcours & expérience{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <textarea
                  id="vol-experience"
                  rows={3}
                  placeholder="Ex : Étudiant en Licence de Mathématiques, enseignant, soutien scolaire déjà réalisé…"
                  value={form.experience}
                  onChange={(e) => setField('experience', e.target.value)}
                  className={inputCls(false) + ' resize-none'}
                />
              </div>

              {targetMission && (
                <div>
                  <label htmlFor="vol-motivation" className={labelCls}>
                    Motivation pour cette mission{' '}
                    <span className="font-normal text-slate-500">(facultatif)</span>
                  </label>
                  <textarea
                    id="vol-motivation"
                    rows={3}
                    placeholder="Ex : Disponible dès cette semaine avec maîtrise du programme demandé…"
                    value={form.mission_motivation}
                    onChange={(e) => setField('mission_motivation', e.target.value)}
                    className={inputCls(false) + ' resize-none'}
                  />
                </div>
              )}
            </div>
          </section>
          </Reveal>

          {/* ── Section 3 : Charte éthique ── */}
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
                <Link to="/transparence" className="text-[#0A6B74] font-bold underline">
                  politique de confidentialité
                </Link>
                .
              </p>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  id="charter"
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

          {/* Bouton unique bien visible (Jaune #FFB627 réservé aux actions bénévoles) */}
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
                <span>
                  {targetMission
                    ? 'Valider mon profil & candidater à la mission'
                    : 'Soumettre ma candidature bénévole'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Encart d'aide */}
        <Reveal variant="up">
        <aside className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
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

          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors shrink-0"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Nous contacter</span>
          </Link>
        </aside>
        </Reveal>
      </div>
    </div>
  );
};
