import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { Subject, DEFAULT_SUBJECTS, CityEntity } from '../../types';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  User,
  GraduationCap,
  MapPin,
  BookMarked,
  Sparkles,
  Clock,
  Wifi,
  Users,
  Send,
  HelpCircle,
  ArrowLeft,
  ArrowRight,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { OriginCitySelector } from '../../components/OriginResidenceSelector';
import { getDeviceId } from '../../utils/device';

const inputCls = (hasError?: boolean) =>
  `w-full rounded-xl border bg-white text-sm text-[#111827] placeholder:text-[#6B7280] px-3.5 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]/25 ${
    hasError ? 'border-[#D95338] ring-2 ring-[#D95338]/15' : 'border-[#D1D5DB] focus:border-[#0A6B74]'
  }`;

const labelCls = 'block text-xs sm:text-[13px] font-semibold text-[#111827] mb-1.5';

const FORMAT_OPTIONS = [
  { value: 'EITHER', label: 'Présentiel ou visio (au choix)', icon: Users },
  { value: 'IN_PERSON', label: 'En présentiel uniquement', icon: MapPin },
  { value: 'REMOTE', label: 'En visio (à distance)', icon: Wifi },
];

const ISLAND_LABELS: Record<string, string> = {
  NGAZIDJA: 'Grande Comore (Ngazidja)',
  NDZUWANI: 'Anjouan (Ndzuwani)',
  MWALI: 'Mohéli (Mwali)',
};

const SCHOOL_LEVEL_LABELS: Record<string, string> = {
  PRIMAIRE: 'Primaire',
  COLLEGE: 'Collège',
  LYCEE: 'Lycée',
};

const STEPS = [
  { id: 1 as const, short: 'Parent', title: '1. Parent ou responsable', icon: User },
  { id: 2 as const, short: 'Élève', title: '2. Élève', icon: GraduationCap },
  { id: 3 as const, short: 'Besoin', title: '3. Besoin pédagogique', icon: BookMarked },
  { id: 4 as const, short: 'Validation', title: '4. Consentement parental', icon: ShieldCheck },
];

type StepId = 1 | 2 | 3 | 4;
type FieldErrors = Partial<Record<string, string>>;

export const RequestSupportPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [currentStep, setCurrentStep] = useState<StepId>(1);
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [requiresActivation, setRequiresActivation] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [selectedOriginCityLabel, setSelectedOriginCityLabel] = useState('');

  const [checkingEmail, setCheckingEmail] = useState(false);
  const [advancingStep, setAdvancingStep] = useState(false);
  const [emailExists, setEmailExists] = useState(false);
  const [lastCheckedEmail, setLastCheckedEmail] = useState('');
  const lastCheckedRef = useRef<{ email: string; exists: boolean } | null>(null);
  const inFlightEmailCheckRef = useRef<{ email: string; promise: Promise<boolean> } | null>(null);

  const [resendingActivation, setResendingActivation] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendFeedback, setResendFeedback] = useState('');
  const [resendError, setResendError] = useState('');

  const [form, setForm] = useState({
    parent_full_name: '',
    parent_phone: '',
    parent_email: '',
    student_first_name: '',
    student_last_name: '',
    birth_year: '',
    school_level: 'COLLEGE',
    grade: '',
    school_name: '',
    island: 'NGAZIDJA',
    city: '',
    origin_city: null as number | null,
    selected_subjects: [] as number[],
    format_preference: 'EITHER',
    urgency: 'MEDIUM',
    availabilities: '',
    difficulties_description: '',
    pedagogical_goals: '',
    parental_consent: false,
  });

  useEffect(() => {
    apiClient
      .get('/pedagogy/subjects/')
      .then((res) => {
        const list = extractResults<Subject>(res.data);
        if (list && list.length > 0) {
          setSubjects((prev) => {
            const map = new Map<number, Subject>();
            prev.forEach((s) => map.set(s.id, s));
            list.forEach((s) => map.set(s.id, s));
            return Array.from(map.values());
          });
        }
      })
      .catch(() => {});

    if (user) {
      setEmailExists(false);
      setForm((prev) => ({
        ...prev,
        parent_full_name: `${user.first_name} ${user.last_name}`.trim(),
        parent_email: user.email,
        parent_phone: user.phone || '',
        island: user.island || 'NGAZIDJA',
        city: user.city || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const checkEmailExists = async (rawEmail: string): Promise<boolean> => {
    const clean = rawEmail.trim().toLowerCase();
    if (user || !clean || !clean.includes('@') || !clean.includes('.')) {
      return false;
    }
    if (lastCheckedRef.current?.email === clean || clean === lastCheckedEmail) {
      return lastCheckedRef.current?.email === clean ? lastCheckedRef.current.exists : emailExists;
    }
    if (inFlightEmailCheckRef.current?.email === clean) {
      return inFlightEmailCheckRef.current.promise;
    }

    setCheckingEmail(true);
    const requestPromise = apiClient
      .post('/auth/check-email/', { email: clean })
      .then((res) => {
        const exists = Boolean(res.data?.exists);
        lastCheckedRef.current = { email: clean, exists };
        setLastCheckedEmail(clean);
        setEmailExists(exists);
        return exists;
      })
      .catch(() => false)
      .finally(() => {
        if (inFlightEmailCheckRef.current?.email === clean) {
          inFlightEmailCheckRef.current = null;
        }
        setCheckingEmail(false);
      });

    inFlightEmailCheckRef.current = { email: clean, promise: requestPromise };
    return requestPromise;
  };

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

  const toggleSubject = (id: number) => {
    const next = form.selected_subjects.includes(id)
      ? form.selected_subjects.filter((s) => s !== id)
      : [...form.selected_subjects, id];
    setField('selected_subjects', next);
  };

  const validateStep = (step: StepId): FieldErrors => {
    const errors: FieldErrors = {};

    if (step === 1) {
      if (!form.parent_full_name.trim()) {
        errors.parent_full_name = 'Veuillez indiquer le nom et prénom du parent ou responsable.';
      }
      if (!form.parent_phone.trim()) {
        errors.parent_phone = 'Veuillez indiquer un numéro de téléphone ou WhatsApp.';
      }
      if (!user) {
        if (!form.parent_email.trim() || !form.parent_email.includes('@')) {
          errors.parent_email = 'Veuillez saisir une adresse e-mail valide.';
        }
      }
    }

    if (step === 2) {
      if (!form.student_first_name.trim()) {
        errors.student_first_name = "Veuillez indiquer le prénom de l'élève.";
      }
      if (!form.student_last_name.trim()) {
        errors.student_last_name = "Veuillez indiquer le nom de famille de l'élève.";
      }
      if (!form.grade.trim()) {
        errors.grade = 'Veuillez préciser la classe (ex : CM2, 3ème, Terminale).';
      }
      if (!form.city.trim()) {
        errors.city = 'Veuillez indiquer la ville ou le village.';
      }
    }

    if (step === 3) {
      if (form.selected_subjects.length === 0) {
        errors.selected_subjects = 'Veuillez sélectionner au moins une matière.';
      }
      if (form.difficulties_description.trim().length < 20) {
        errors.difficulties_description =
          'Veuillez décrire brièvement le besoin (au moins 20 caractères).';
      }
    }

    if (step === 4) {
      if (!form.parental_consent) {
        errors.parental_consent =
          "L'accord parental est obligatoire pour inscrire un élève mineur.";
      }
    }

    return errors;
  };

  const validateForm = (): { errors: FieldErrors; firstInvalidStep: StepId | null } => {
    const allErrors: FieldErrors = {};
    let firstInvalidStep: StepId | null = null;
    for (const s of [1, 2, 3, 4] as StepId[]) {
      const stepErrors = validateStep(s);
      if (Object.keys(stepErrors).length > 0) {
        if (firstInvalidStep === null) firstInvalidStep = s;
        Object.assign(allErrors, stepErrors);
      }
    }
    return { errors: allErrors, firstInvalidStep };
  };

  const focusFirstError = (errors: FieldErrors) => {
    const firstKey = Object.keys(errors)[0];
    if (!firstKey) return;
    window.setTimeout(() => {
      const el = document.getElementById(`field-${firstKey}`);
      if (el?.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
  };

  const handleNextStep = async () => {
    setGlobalError('');
    const stepErrors = validateStep(currentStep);
    if (Object.keys(stepErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...stepErrors }));
      focusFirstError(stepErrors);
      return;
    }
    if (currentStep === 1 && !user) {
      setAdvancingStep(true);
      try {
        const exists = await checkEmailExists(form.parent_email);
        if (exists) {
          const el = document.getElementById('field-parent_email');
          if (el?.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
      } finally {
        setAdvancingStep(false);
      }
    }
    if (currentStep < 4) {
      setCurrentStep((prev) => (prev + 1) as StepId);
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handlePrevStep = () => {
    setGlobalError('');
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as StepId);
    }
  };

  const handleJumpToStep = async (target: StepId) => {
    if (target === currentStep) return;
    if (target < currentStep) {
      setCurrentStep(target);
      return;
    }
    for (let s = 1; s < target; s += 1) {
      const stepErrors = validateStep(s as StepId);
      if (Object.keys(stepErrors).length > 0) {
        setCurrentStep(s as StepId);
        setFieldErrors((prev) => ({ ...prev, ...stepErrors }));
        focusFirstError(stepErrors);
        return;
      }
      if (s === 1 && !user) {
        const exists = await checkEmailExists(form.parent_email);
        if (exists) {
          setCurrentStep(1);
          return;
        }
      }
    }
    setCurrentStep(target);
  };

  const handleResendActivation = async () => {
    if (!submittedEmail || resendingActivation || resendCooldown > 0) return;
    setResendingActivation(true);
    setResendFeedback('');
    setResendError('');
    try {
      const res = await apiClient.post('/auth/resend-activation/', {
        email: submittedEmail,
        device_id: getDeviceId(),
      });
      setResendFeedback(
        res.data?.detail ||
          `Un nouvel e-mail d'activation vient d'être envoyé à ${submittedEmail}.`
      );
      setResendCooldown(Number(res.data?.cooldown_seconds) || 60);
    } catch (err: any) {
      const retryAfter = Number(err?.response?.data?.retry_after_seconds);
      if (!Number.isNaN(retryAfter) && retryAfter > 0) {
        setResendCooldown(retryAfter);
      }
      setResendError(
        formatApiError(err, "Impossible de renvoyer l'e-mail d'activation pour le moment.")
      );
    } finally {
      setResendingActivation(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGlobalError('');

    const { errors, firstInvalidStep } = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (firstInvalidStep) setCurrentStep(firstInvalidStep);
      focusFirstError(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (!user) {
        const publicPayload: Record<string, any> = {
          parent_full_name: form.parent_full_name.trim(),
          parent_email: form.parent_email.trim().toLowerCase(),
          parent_phone: form.parent_phone.trim(),
          student_first_name: form.student_first_name.trim(),
          student_last_name: form.student_last_name.trim(),
          school_level: form.school_level,
          grade: form.grade.trim(),
          island: form.island,
          city: form.city.trim(),
          origin_city: form.origin_city,
          subjects_ids: form.selected_subjects,
          difficulties_description: form.difficulties_description.trim(),
          pedagogical_goals: form.pedagogical_goals.trim(),
          format_preference: form.format_preference,
          availabilities: form.availabilities.trim(),
          urgency: form.urgency || 'MEDIUM',
          parental_consent_granted: true,
          device_id: getDeviceId(),
        };
        if (form.birth_year.trim()) {
          const parsedYear = parseInt(form.birth_year.trim(), 10);
          if (!Number.isNaN(parsedYear)) {
            publicPayload.birth_year = parsedYear;
          }
        }
        if (form.school_name.trim()) {
          publicPayload.school_name = form.school_name.trim();
        }

        const publicRes = await apiClient.post('/pedagogy/public-request/', publicPayload);
        setGeneratedCode(publicRes.data?.student?.anonymous_code || '');
        setSubmittedEmail(
          publicRes.data?.parent_email || form.parent_email.trim().toLowerCase()
        );
        setRequiresActivation(true);
        setResendCooldown(0);
        setIsSuccess(true);
        if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      const parts = form.parent_full_name.trim().split(/\s+/);
      const firstName = parts[0] || user.first_name || 'Parent';
      const lastName = parts.slice(1).join(' ') || user.last_name || firstName;
      try {
        await apiClient.patch('/auth/me/', {
          first_name: firstName,
          last_name: lastName,
          phone: form.parent_phone.trim(),
          island: form.island,
          city: form.city.trim(),
        });
      } catch {
        // Mise à jour non bloquante si profil déjà renseigné
      }

      const studentPayload: Record<string, any> = {
        first_name: form.student_first_name.trim(),
        last_name: form.student_last_name.trim(),
        school_level: form.school_level,
        grade: form.grade.trim(),
        island: form.island,
        city: form.city.trim(),
        origin_city: form.origin_city,
        parental_consent_granted: true,
      };
      if (form.birth_year.trim()) {
        const parsedYear = parseInt(form.birth_year.trim(), 10);
        if (!Number.isNaN(parsedYear)) {
          studentPayload.birth_year = parsedYear;
        }
      }
      if (form.school_name.trim()) {
        studentPayload.school_name = form.school_name.trim();
      }

      const studentRes = await apiClient.post('/pedagogy/students/', studentPayload);

      const newStudent = studentRes.data;
      setGeneratedCode(newStudent.anonymous_code);

      await apiClient.post('/pedagogy/requests/', {
        student: newStudent.id,
        subjects_ids: form.selected_subjects,
        difficulties_description: form.difficulties_description.trim(),
        pedagogical_goals: form.pedagogical_goals.trim(),
        format_preference: form.format_preference,
        availabilities: form.availabilities.trim(),
        urgency: form.urgency || 'MEDIUM',
      });

      setRequiresActivation(false);
      setIsSuccess(true);
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err: any) {
      if (err?.response?.status === 409 || err?.response?.data?.code === 'EMAIL_EXISTS') {
        setEmailExists(true);
        setLastCheckedEmail(form.parent_email.trim().toLowerCase());
        setCurrentStep(1);
      }
      setGlobalError(
        formatApiError(err, "Une erreur est survenue lors de l'envoi. Veuillez vérifier vos informations.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  /* ── Message de confirmation après envoi ── */
  if (isSuccess) {
    return (
      <div className="jm-coord-light min-h-[70vh] flex items-center justify-center px-4 pt-28 pb-14 bg-[#F5F5F7]" style={{ colorScheme: 'light' }}>
        <div className="max-w-lg w-full bg-white rounded-[20px] border border-[rgba(0,0,0,0.08)] overflow-hidden shadow-sm">
          <div className="p-7 sm:p-9 text-center space-y-6">
            <div className="relative mx-auto w-20 h-20">
              <div className="w-20 h-20 rounded-full bg-[#0A6B74] flex items-center justify-center shadow-md">
                <CheckCircle2 className="w-10 h-10 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#FFB627] border-2 border-white flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-[#12355B]" />
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-[#111827]">
                Demande enregistrée !
              </h1>
              <p className="text-[#4B5563] text-sm leading-relaxed">
                Votre demande de soutien scolaire gratuit a bien été transmise à notre équipe de coordination.
              </p>
            </div>

            <div className="bg-[#F5F5F7] border border-[#E5E7EB] rounded-2xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#0A6B74] uppercase tracking-wider">
                Identifiant du dossier élève
              </p>
              <p className="text-2xl font-mono font-extrabold text-[#111827] tracking-widest bg-white border border-[#E5E7EB] rounded-xl py-3 px-4">
                {generatedCode}
              </p>
              <p className="text-xs text-[#4B5563]">
                Conservez cet identifiant : il permet de retrouver et suivre le dossier de l’élève.
              </p>
            </div>

            {requiresActivation ? (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 text-left space-y-3">
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#92400E] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs text-[#92400E] leading-relaxed">
                    <p className="font-bold text-[#111827]">
                      Activez votre espace famille par e-mail (valable 48h)
                    </p>
                    <p>
                      Un lien d&apos;activation vient d&apos;être envoyé à{' '}
                      <strong className="text-[#111827]">{submittedEmail}</strong> pour définir
                      votre mot de passe et accéder à votre espace parent.
                    </p>
                    <p className="font-medium">
                      Pensez à vérifier votre dossier Courrier indésirable / Spams si vous ne
                      voyez pas l&apos;e-mail dans votre boîte de réception.
                    </p>
                  </div>
                </div>

                {resendFeedback && (
                  <p
                    role="status"
                    className="text-xs font-medium text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl p-2.5"
                  >
                    {resendFeedback}
                  </p>
                )}

                {resendError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-2.5"
                  >
                    {resendError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleResendActivation()}
                  disabled={resendingActivation || resendCooldown > 0}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-full border border-[#D1D5DB] bg-white hover:bg-[#F5F5F7] disabled:opacity-60 text-[#111827] font-semibold text-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${resendingActivation ? 'animate-spin' : ''}`} />
                  <span>
                    {resendingActivation
                      ? 'Envoi en cours...'
                      : resendCooldown > 0
                        ? `Renvoyer l'e-mail d'activation (${resendCooldown}s)`
                        : "Renvoyer l'e-mail d'activation"}
                  </span>
                </button>
              </div>
            ) : null}

            <div className="bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl p-4 text-left space-y-2.5">
              <p className="text-xs font-bold text-[#065F46]">Prochaines étapes :</p>
              <div className="space-y-2">
                {[
                  requiresActivation
                    ? 'Activez votre espace via le lien reçu par e-mail (48h) et choisissez votre mot de passe'
                    : 'Échange rapide avec notre coordination sous 48h',
                  'Mise en relation avec un mentor bénévole qualifié',
                  'Démarrage des séances en présentiel ou en visio',
                ].map((t, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-xs text-[#065F46]">
                    <div className="w-5 h-5 rounded-full bg-[#0A6B74] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                      {i + 1}
                    </div>
                    <span>{t}</span>
                  </div>
                ))}
              </div>
            </div>

            {requiresActivation ? (
              <Link
                to={`/login?email=${encodeURIComponent(submittedEmail)}`}
                className="block w-full py-3.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-sm transition-colors text-center"
              >
                Me connecter après activation
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="w-full py-3.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Accéder à mon espace famille
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const selectedSubjectsLabels = subjects
    .filter((s) => form.selected_subjects.includes(s.id))
    .map((s) => s.name);
  const formatLabel = FORMAT_OPTIONS.find((f) => f.value === form.format_preference)?.label || '';
  const progressPercent = Math.round((currentStep / 4) * 100);

  return (
    <div className="jm-coord-light bg-[#F5F5F7] text-[#111827] pb-16 min-h-screen" style={{ colorScheme: 'light' }}>
      {/* En-tête sobre en mode clair strict */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-7 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
              Soutien scolaire 100 % gratuit &bull; Confidentiel
            </p>
            <h1 className="font-sans text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-[#111827]">
              Demande de soutien scolaire
            </h1>
            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed max-w-2xl">
              Ce formulaire s’adresse aux <strong className="text-[#111827]">parents et responsables légaux</strong> souhaitant inscrire un élève du primaire, du collège ou du lycée à un accompagnement scolaire bénévole et <strong className="text-[#111827]">entièrement gratuit</strong>.
            </p>
          </div>

          {/* Barre de progression & Stepper 4 étapes */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between text-xs font-semibold text-[#4B5563]">
              <span>Étape {currentStep} sur 4</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E5E7EB] overflow-hidden" role="progressbar" aria-valuenow={currentStep} aria-valuemin={1} aria-valuemax={4}>
              <div
                className="h-full rounded-full bg-[#0A6B74] transition-[width] duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <nav aria-label="Étapes de la demande de soutien" className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {STEPS.map((s) => {
                const Icon = s.icon;
                const active = currentStep === s.id;
                const completed = currentStep > s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void handleJumpToStep(s.id)}
                    aria-current={active ? 'step' : undefined}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] ${
                      active
                        ? 'bg-[#0A6B74]/10 border-[#0A6B74] text-[#0A6B74]'
                        : completed
                        ? 'bg-[#ECFDF5]/60 border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#F5F5F7] border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-[#0A6B74] text-white'
                          : completed
                          ? 'bg-[#065F46] text-white'
                          : 'bg-white text-[#4B5563] border border-[#D1D5DB]'
                      }`}
                    >
                      {completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.id}
                    </span>
                    <span className="min-w-0 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:inline" aria-hidden="true" />
                      <span className="text-xs font-semibold truncate">{s.short}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </section>

      {/* Formulaire compact en 4 étapes */}
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        {globalError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-medium"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{globalError}</span>
            </div>
            {(globalError.includes('connecter') || globalError.includes('associée')) && (
              <Link
                to="/login"
                className="px-4 py-1.5 rounded-full bg-[#111827] text-white font-bold text-xs shrink-0 text-center"
              >
                Se connecter
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {/* ── Étape 1 : Parent ou responsable ── */}
          {currentStep === 1 && (
            <section className="bg-white rounded-[20px] border border-[rgba(0,0,0,0.08)] p-5 sm:p-7 space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-[rgba(0,0,0,0.06)]">
                <div className="w-9 h-9 rounded-xl bg-[#0A6B74]/10 text-[#0A6B74] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-sans text-lg font-bold tracking-[-0.01em] text-[#111827]">
                    1. Parent ou responsable
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    Vos coordonnées pour suivre la demande et organiser l’accompagnement.
                  </p>
                </div>
              </div>

              {user && (
                <div className="p-3.5 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#0A6B74] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    {user.first_name?.[0]}
                    {user.last_name?.[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827] truncate">
                      {user.first_name} {user.last_name}
                    </p>
                    <p className="text-xs text-[#065F46] truncate">
                      {user.email} &bull; Compte connecté (coordonnées pré-remplies)
                    </p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-[#065F46] ml-auto shrink-0" />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div id="field-parent_full_name">
                  <label htmlFor="input-parent-name" className={labelCls}>
                    Nom et prénom *
                  </label>
                  <input
                    id="input-parent-name"
                    type="text"
                    required
                    value={form.parent_full_name}
                    onChange={(e) => setField('parent_full_name', e.target.value)}
                    placeholder="Ex : Fatima Mohamed"
                    className={inputCls(!!fieldErrors.parent_full_name)}
                  />
                  {fieldErrors.parent_full_name && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.parent_full_name}
                    </p>
                  )}
                </div>

                <div id="field-parent_phone">
                  <label htmlFor="input-parent-phone" className={labelCls}>
                    Téléphone ou WhatsApp *
                  </label>
                  <input
                    id="input-parent-phone"
                    type="tel"
                    required
                    value={form.parent_phone}
                    onChange={(e) => setField('parent_phone', e.target.value)}
                    placeholder="Ex : +269 321 00 00"
                    className={inputCls(!!fieldErrors.parent_phone)}
                  />
                  {fieldErrors.parent_phone && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.parent_phone}
                    </p>
                  )}
                </div>

                {!user && (
                  <div id="field-parent_email" className="md:col-span-2 space-y-2">
                    <label htmlFor="input-parent-email" className={labelCls}>
                      Adresse e-mail *
                    </label>
                    <input
                      id="input-parent-email"
                      type="email"
                      required
                      value={form.parent_email}
                      onChange={(e) => {
                        setField('parent_email', e.target.value);
                        setEmailExists(false);
                        setLastCheckedEmail('');
                        lastCheckedRef.current = null;
                      }}
                      onBlur={() => {
                        if (form.parent_email.includes('@')) {
                          void checkEmailExists(form.parent_email);
                        }
                      }}
                      placeholder="votre@email.com"
                      className={inputCls(!!fieldErrors.parent_email)}
                    />
                    {fieldErrors.parent_email && (
                      <p className="mt-1 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.parent_email}
                      </p>
                    )}

                    {emailExists ? (
                      <div
                        role="status"
                        data-testid="existing-email-banner"
                        className="mt-2 p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 text-xs text-[#92400E]">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>
                            Cette adresse e-mail possède déjà un compte JeMentore. Connectez-vous
                            pour retrouver vos coordonnées et déposer votre demande.
                          </span>
                        </div>
                        <Link
                          to={`/login?email=${encodeURIComponent(
                            form.parent_email.trim().toLowerCase()
                          )}&redirect=${encodeURIComponent('/demande-soutien')}`}
                          className="self-start sm:self-auto px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs whitespace-nowrap transition-colors"
                        >
                          Se connecter
                        </Link>
                      </div>
                    ) : (
                      <p className="text-xs text-[#4B5563]">
                        Aucun mot de passe requis maintenant : un lien d&apos;activation vous sera
                        envoyé après l&apos;envoi de la demande pour définir votre mot de passe.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {!user && !emailExists && (
                <p className="text-xs text-[#4B5563]">
                  Vous avez déjà un compte ?{' '}
                  <Link
                    to={`/login?redirect=${encodeURIComponent('/demande-soutien')}${
                      form.parent_email.trim()
                        ? `&email=${encodeURIComponent(form.parent_email.trim().toLowerCase())}`
                        : ''
                    }`}
                    className="text-[#0A6B74] font-semibold hover:underline"
                  >
                    Se connecter
                  </Link>
                </p>
              )}
            </section>
          )}

          {/* ── Étape 2 : Élève ── */}
          {currentStep === 2 && (
            <section className="bg-white rounded-[20px] border border-[rgba(0,0,0,0.08)] p-5 sm:p-7 space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-[rgba(0,0,0,0.06)]">
                <div className="w-9 h-9 rounded-xl bg-[#0A6B74]/10 text-[#0A6B74] flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-sans text-lg font-bold tracking-[-0.01em] text-[#111827]">
                    2. Élève
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    Renseignez les informations de l’élève afin de permettre un accompagnement adapté.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div id="field-student_first_name">
                  <label htmlFor="input-student-first" className={labelCls}>
                    Prénom de l’élève *
                  </label>
                  <input
                    id="input-student-first"
                    type="text"
                    required
                    value={form.student_first_name}
                    onChange={(e) => setField('student_first_name', e.target.value)}
                    placeholder="Prénom de l'élève"
                    className={inputCls(!!fieldErrors.student_first_name)}
                  />
                  {fieldErrors.student_first_name && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.student_first_name}
                    </p>
                  )}
                </div>

                <div id="field-student_last_name">
                  <label htmlFor="input-student-last" className={labelCls}>
                    Nom de famille de l’élève *
                  </label>
                  <input
                    id="input-student-last"
                    type="text"
                    required
                    value={form.student_last_name}
                    onChange={(e) => setField('student_last_name', e.target.value)}
                    placeholder="Nom de famille complet"
                    className={inputCls(!!fieldErrors.student_last_name)}
                  />
                  {fieldErrors.student_last_name && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.student_last_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="input-school-level" className={labelCls}>
                    Niveau scolaire *
                  </label>
                  <select
                    id="input-school-level"
                    value={form.school_level}
                    onChange={(e) => setField('school_level', e.target.value)}
                    className={inputCls(false)}
                  >
                    <option value="PRIMAIRE">Primaire</option>
                    <option value="COLLEGE">Collège</option>
                    <option value="LYCEE">Lycée</option>
                  </select>
                </div>

                <div id="field-grade">
                  <label htmlFor="input-grade" className={labelCls}>
                    Classe *
                  </label>
                  <input
                    id="input-grade"
                    type="text"
                    required
                    value={form.grade}
                    onChange={(e) => setField('grade', e.target.value)}
                    placeholder="Ex : CM2, 3ème, Terminale"
                    className={inputCls(!!fieldErrors.grade)}
                  />
                  {fieldErrors.grade && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.grade}
                    </p>
                  )}
                </div>

                <div className="md:col-span-2 rounded-2xl p-4 space-y-3 bg-[#F5F5F7]/70 border border-[#E5E7EB]">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB]">
                    <span className="text-xs sm:text-sm font-bold text-[#111827]">
                      Résidence actuelle de l&apos;élève
                    </span>
                    <span className="text-[11px] text-[#4B5563]">
                      Lieu où vit actuellement l&apos;élève
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="input-island" className={labelCls}>
                        Île (résidence actuelle) *
                      </label>
                      <select
                        id="input-island"
                        value={form.island}
                        onChange={(e) => setField('island', e.target.value)}
                        className={inputCls(false)}
                      >
                        <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                        <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                        <option value="MWALI">Mohéli (Mwali)</option>
                      </select>
                    </div>

                    <div id="field-city">
                      <label htmlFor="input-city" className={labelCls}>
                        Localité (ville ou village actuel) *
                      </label>
                      <input
                        id="input-city"
                        type="text"
                        required
                        value={form.city}
                        onChange={(e) => setField('city', e.target.value)}
                        placeholder="Ex : Moroni, Mutsamudu, Fomboni"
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

                <div>
                  <label htmlFor="input-birth-year" className={labelCls}>
                    Année de naissance{' '}
                    <span className="font-normal text-[#4B5563]">(facultatif)</span>
                  </label>
                  <input
                    id="input-birth-year"
                    type="number"
                    min={2002}
                    max={2022}
                    value={form.birth_year}
                    onChange={(e) => setField('birth_year', e.target.value)}
                    placeholder="Ex : 2011"
                    className={inputCls(false)}
                  />
                </div>

                <div>
                  <label htmlFor="input-school-name" className={labelCls}>
                    Établissement scolaire{' '}
                    <span className="font-normal text-[#4B5563]">(facultatif)</span>
                  </label>
                  <input
                    id="input-school-name"
                    type="text"
                    value={form.school_name}
                    onChange={(e) => setField('school_name', e.target.value)}
                    placeholder="Ex : Collège de Moroni Sud"
                    className={inputCls(false)}
                  />
                </div>

                <div className="md:col-span-2">
                  <OriginCitySelector
                    originCityId={form.origin_city}
                    onChangeOriginCity={(id, cityObj?: CityEntity | null) => {
                      setField('origin_city', id);
                      setSelectedOriginCityLabel(
                        cityObj ? `${cityObj.name} (${cityObj.island_name})` : ''
                      );
                    }}
                    label="Île et ville d'origine de l'élève (Comores)"
                    hideStatusBadge
                    helperText="Information facultative à l'inscription — le rattachement territorial est vérifié par la coordination lors de l'étude du dossier."
                  />
                </div>
              </div>
            </section>
          )}

          {/* ── Étape 3 : Besoin pédagogique ── */}
          {currentStep === 3 && (
            <section className="bg-white rounded-[20px] border border-[rgba(0,0,0,0.08)] p-5 sm:p-7 space-y-5">
              <div className="flex items-center gap-3 pb-3 border-b border-[rgba(0,0,0,0.06)]">
                <div className="w-9 h-9 rounded-xl bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] flex items-center justify-center shrink-0">
                  <BookMarked className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-sans text-lg font-bold tracking-[-0.01em] text-[#111827]">
                    3. Besoin pédagogique
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    Matières, format souhaité et créneaux disponibles.
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div id="field-selected_subjects">
                  <span className={labelCls}>Matières souhaitées *</span>
                  <div className="flex flex-wrap gap-2">
                    {subjects.map((s) => {
                      const selected = form.selected_subjects.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => toggleSubject(s.id)}
                          aria-pressed={selected}
                          className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] ${
                            selected
                              ? 'bg-[#0A6B74] text-white border-[#0A6B74]'
                              : 'bg-[#F5F5F7] text-[#111827] border-[#E5E7EB] hover:border-[#0A6B74]'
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
                  <span className={labelCls}>Présentiel ou visio *</span>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {FORMAT_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const sel = form.format_preference === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={sel}
                          onClick={() => setField('format_preference', opt.value)}
                          className={`p-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] ${
                            sel
                              ? 'border-[#0A6B74] bg-[#0A6B74]/10 text-[#111827]'
                              : 'border-[#E5E7EB] bg-[#F5F5F7]/60 text-[#111827] hover:border-[#0A6B74]/50'
                          }`}
                        >
                          <span className="flex items-center gap-2 text-xs font-semibold">
                            <Icon className={`w-4 h-4 shrink-0 ${sel ? 'text-[#0A6B74]' : 'text-[#4B5563]'}`} />
                            <span>{opt.label}</span>
                          </span>
                          {sel && <CheckCircle2 className="w-4 h-4 text-[#0A6B74] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div id="field-difficulties_description">
                  <label htmlFor="input-difficulties" className={labelCls}>
                    Difficultés ou besoins constatés (20 caractères min.) *
                  </label>
                  <textarea
                    id="input-difficulties"
                    required
                    rows={3}
                    value={form.difficulties_description}
                    onChange={(e) => setField('difficulties_description', e.target.value)}
                    placeholder="Ex : Besoin d’aide en mathématiques et en méthode de révision pour le Brevet…"
                    className={inputCls(!!fieldErrors.difficulties_description) + ' resize-none'}
                  />
                  {fieldErrors.difficulties_description && (
                    <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                      {fieldErrors.difficulties_description}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="input-availabilities" className={labelCls}>
                      Disponibilités{' '}
                      <span className="font-normal text-[#4B5563]">(facultatif)</span>
                    </label>
                    <div className="relative">
                      <Clock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-3 pointer-events-none" />
                      <input
                        id="input-availabilities"
                        type="text"
                        value={form.availabilities}
                        onChange={(e) => setField('availabilities', e.target.value)}
                        placeholder="Ex : Mercredi après-midi, samedi matin…"
                        className={inputCls(false) + ' pl-10'}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="input-goals" className={labelCls}>
                      Objectifs souhaités{' '}
                      <span className="font-normal text-[#4B5563]">(facultatif)</span>
                    </label>
                    <input
                      id="input-goals"
                      type="text"
                      value={form.pedagogical_goals}
                      onChange={(e) => setField('pedagogical_goals', e.target.value)}
                      placeholder="Ex : Reprendre confiance, préparer un examen…"
                      className={inputCls(false)}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="input-urgency" className={labelCls}>
                    Degré d’urgence{' '}
                    <span className="font-normal text-[#4B5563]">(facultatif)</span>
                  </label>
                  <select
                    id="input-urgency"
                    value={form.urgency}
                    onChange={(e) => setField('urgency', e.target.value)}
                    className={inputCls(false)}
                  >
                    <option value="MEDIUM">Standard — dès qu’un mentor est disponible</option>
                    <option value="LOW">Souple — sans urgence particulière</option>
                    <option value="HIGH">Prioritaire — difficultés marquées en cours d’année</option>
                    <option value="EXAM">Examen proche (Brevet, Baccalauréat…)</option>
                  </select>
                </div>
              </div>
            </section>
          )}

          {/* ── Étape 4 : Récapitulatif court & Consentement parental ── */}
          {currentStep === 4 && (
            <section
              id="field-parental_consent"
              className="bg-white rounded-[20px] border border-[rgba(0,0,0,0.08)] p-5 sm:p-7 space-y-5"
            >
              <div className="flex items-center gap-3 pb-3 border-b border-[rgba(0,0,0,0.06)]">
                <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-sans text-lg font-bold tracking-[-0.01em] text-[#111827]">
                    4. Récapitulatif &amp; consentement parental
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    Vérifiez les informations principales puis confirmez votre accord parental.
                  </p>
                </div>
              </div>

              {/* Récapitulatif court */}
              <div className="rounded-2xl bg-[#F5F5F7] border border-[#E5E7EB] p-4 space-y-2.5 text-xs">
                <div className="font-bold uppercase tracking-wider text-[11px] text-[#0A6B74]">
                  Récapitulatif de la demande
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[#374151]">
                  <div>
                    <span className="text-[#4B5563]">Parent / Responsable :</span>{' '}
                    <strong className="text-[#111827]">{form.parent_full_name}</strong> ({form.parent_phone})
                  </div>
                  <div>
                    <span className="text-[#4B5563]">Élève :</span>{' '}
                    <strong className="text-[#111827]">
                      {form.student_first_name} {form.student_last_name}
                    </strong>{' '}
                    ({form.grade} &bull; {SCHOOL_LEVEL_LABELS[form.school_level] || form.school_level})
                  </div>
                  <div>
                    <span className="text-[#4B5563]">Résidence :</span>{' '}
                    <strong className="text-[#111827]">
                      {form.city} &middot; {ISLAND_LABELS[form.island] || form.island}
                    </strong>
                    {selectedOriginCityLabel && (
                      <span className="block text-[#4B5563] mt-0.5">
                        Origine déclarée : {selectedOriginCityLabel} (à vérifier par la coordination)
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[#4B5563]">Matières &amp; format :</span>{' '}
                    <strong className="text-[#111827]">
                      {selectedSubjectsLabels.join(', ') || 'Général'}
                    </strong>{' '}
                    &bull; {formatLabel}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F5F5F7]/70 border border-[#D1D5DB] space-y-3">
                <p className="text-xs text-[#374151] leading-relaxed">
                  En validant cette demande, vous autorisez l’inscription de l’élève et la mise en relation encadrée avec un mentor bénévole, conformément à notre{' '}
                  <Link to="/charte-ethique" className="text-[#0A6B74] font-semibold underline">
                    charte éthique et de protection des mineurs
                  </Link>{' '}
                  et à notre{' '}
                  <Link to="/charte-ethique" className="text-[#0A6B74] font-semibold underline">
                    politique de confidentialité
                  </Link>
                  .
                </p>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.parental_consent}
                    onChange={(e) => setField('parental_consent', e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded border-[#D1D5DB] text-[#0A6B74] focus:ring-[#0A6B74]"
                  />
                  <span className="text-xs sm:text-sm font-semibold text-[#111827] leading-snug">
                    Je confirme être le parent ou représentant légal de l’élève et donne mon accord parental obligatoire. *
                  </span>
                </label>

                {fieldErrors.parental_consent && (
                  <p className="text-xs font-semibold text-[#D95338]" role="alert">
                    {fieldErrors.parental_consent}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Barre de navigation Précédent / Suivant ou CTA final unique */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={handlePrevStep}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-[#D1D5DB] bg-white hover:bg-[#F5F5F7] text-[#111827] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Précédent</span>
              </button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {currentStep < 4 ? (
              <button
                type="button"
                disabled={advancingStep}
                onClick={() => void handleNextStep()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0A6B74] hover:bg-[#08565E] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-2"
              >
                <span>{advancingStep || checkingEmail ? 'Vérification...' : 'Suivant'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] disabled:opacity-50 text-white font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-2"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Envoi de la demande en cours…</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Envoyer la demande de soutien gratuit</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        {/* Aide aux familles sans mention "À définir" */}
        <aside className="bg-white rounded-2xl border border-[rgba(0,0,0,0.08)] p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <HelpCircle className="w-4 h-4 text-[#0A6B74] shrink-0" />
            <span>Besoin d’aide pour remplir le formulaire ?</span>
          </div>
          <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
            Si vous rencontrez une difficulté, notre équipe de coordination peut enregistrer la demande avec vous ou vous orienter vers un relais local.
          </p>
          <div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A6B74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] rounded"
            >
              <span>Contacter la coordination</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
};
