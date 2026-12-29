import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { Subject, DEFAULT_SUBJECTS } from '../../types';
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
  Lock,
  Phone,
  Mail,
  Send,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { OriginCitySelector } from '../../components/OriginResidenceSelector';
import { Reveal } from '../../components/Reveal';

const inputCls = (hasError?: boolean) =>
  `w-full text-sm px-4 py-3 border rounded-xl bg-white text-[#12355B] focus:outline-none focus:ring-2 transition-all placeholder:text-slate-400 ${
    hasError
      ? 'border-[#D95338] focus:border-[#D95338] focus:ring-[#D95338]/15'
      : 'border-slate-300 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';

const FORMAT_OPTIONS = [
  { value: 'EITHER', label: 'Présentiel ou visio (au choix)', icon: Users },
  { value: 'IN_PERSON', label: 'En présentiel uniquement', icon: MapPin },
  { value: 'REMOTE', label: 'En visio (à distance)', icon: Wifi },
];

type FieldErrors = Partial<Record<string, string>>;

export const RequestSupportPage: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [submitting, setSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [generatedCode, setGeneratedCode] = useState('');
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const [form, setForm] = useState({
    parent_full_name: '',
    parent_phone: '',
    parent_email: '',
    parent_password: '',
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

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};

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
      if (form.parent_password.length < 6) {
        errors.parent_password = 'Le mot de passe doit contenir au moins 6 caractères.';
      }
    }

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

    if (form.selected_subjects.length === 0) {
      errors.selected_subjects = 'Veuillez sélectionner au moins une matière.';
    }
    if (form.difficulties_description.trim().length < 20) {
      errors.difficulties_description =
        'Veuillez décrire brièvement le besoin (au moins 20 caractères).';
    }
    if (!form.parental_consent) {
      errors.parental_consent =
        "L'accord parental est obligatoire pour inscrire un élève mineur.";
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
        const parts = form.parent_full_name.trim().split(/\s+/);
        const firstName = parts[0] || 'Parent';
        const lastName = parts.slice(1).join(' ') || parts[0] || 'Responsable';

        await apiClient.post('/auth/register/', {
          username: form.parent_email.split('@')[0] + '_' + Math.floor(Math.random() * 1000),
          email: form.parent_email.trim().toLowerCase(),
          password: form.parent_password,
          first_name: firstName,
          last_name: lastName,
          role: 'PARENT',
          phone: form.parent_phone.trim(),
          island: form.island,
          city: form.city.trim(),
        });

        const loginRes = await apiClient.post('/auth/login/', {
          email: form.parent_email.trim().toLowerCase(),
          password: form.parent_password,
        });
        login(loginRes.data);
      } else {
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

      setIsSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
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
      <div className="min-h-[70vh] flex items-center justify-center px-4 pt-28 pb-14">
        <div className="jm-hero-scale max-w-lg w-full bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-[0_24px_60px_-20px_rgba(18,53,91,0.18)]">
          <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
          <div className="p-7 sm:p-9 text-center space-y-6">
            <div className="relative mx-auto w-20 h-20">
              <div className="w-20 h-20 rounded-full bg-[#0E7C86] flex items-center justify-center shadow-lg">
                <CheckCircle2 className="w-10 h-10 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-[#FFB627] border-2 border-white flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-[#12355B]" />
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Demande enregistrée !
              </h1>
              <p className="text-slate-600 text-sm leading-relaxed">
                Votre demande de soutien scolaire gratuit a bien été transmise à notre équipe de coordination.
              </p>
            </div>

            <div className="bg-[#F7FAFC] border border-slate-200 rounded-2xl p-5 space-y-2">
              <p className="text-xs font-bold text-[#0A6B74] uppercase tracking-wider">
                Identifiant du dossier élève
              </p>
              <p className="text-2xl font-mono font-extrabold text-[#12355B] tracking-widest bg-white border border-slate-200 rounded-xl py-3 px-4">
                {generatedCode}
              </p>
              <p className="text-xs text-slate-600">
                Conservez cet identifiant : il permet de retrouver et suivre le dossier de l’élève.
              </p>
            </div>

            <div className="bg-[#0E7C86]/10 border border-[#0E7C86]/25 rounded-2xl p-4 text-left space-y-2.5">
              <p className="text-xs font-bold text-[#12355B]">Prochaines étapes :</p>
              <div className="space-y-2">
                {[
                  'Échange rapide avec notre coordination sous 48h',
                  'Mise en relation avec un mentor bénévole qualifié',
                  'Démarrage des séances en présentiel ou en visio',
                ].map((t, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-xs text-[#12355B]">
                    <div className="w-5 h-5 rounded-full bg-[#0E7C86] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                      {i + 1}
                    </div>
                    <span>{t}</span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="jm-btn-shine w-full py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-md transition-all cursor-pointer"
            >
              Accéder à mon espace famille
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-16">
      {/* ═══════════════════════════════════════════════════════════════════════
          2. TITRE ET INTRODUCTION (Logo en filigrane sur un côté seulement)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="bg-[#FAF9F6] border-b border-slate-200">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-24 sm:pt-28 pb-10 space-y-3">
          <p className="jm-hero-enter text-xs font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
            Soutien scolaire 100 % gratuit &bull; Confidentiel
          </p>

          <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-4xl font-bold text-[#12355B] tracking-[-0.02em]">
            Demande de soutien scolaire
          </h1>

          <p className="jm-hero-enter jm-delay-200 text-sm sm:text-base text-slate-700 leading-relaxed">
            Ce formulaire s’adresse aux <strong>parents et responsables légaux</strong> souhaitant inscrire un élève du primaire, du collège ou du lycée à un accompagnement scolaire bénévole et <strong>entièrement gratuit</strong>.
          </p>
        </div>

        {/* ═══════════════════════════════════════════════════════════════════════
            3. ÉTAPES APRÈS L'ENVOI (Courte frise : demande, échange, binôme, séances)
        ════════════════════════════════════════════════════════════════════════ */}
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pb-10 relative z-10">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0A6B74] mb-3">
            Ce qui se passe après l’envoi
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { step: '1', label: 'Demande', desc: 'Envoi du formulaire' },
              { step: '2', label: 'Échange', desc: 'Contact sous 48h' },
              { step: '3', label: 'Binôme', desc: 'Choix d’un mentor' },
              { step: '4', label: 'Séances', desc: 'Suivi régulier' },
            ].map((item, idx) => (
              <div
                key={item.step}
                className="rounded-2xl bg-white border border-slate-200 p-3.5 shadow-2xs"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#0E7C86] text-white'
                        : idx === 1
                        ? 'bg-[#FFB627] text-[#12355B]'
                        : idx === 2
                        ? 'bg-[#12355B] text-white'
                        : 'bg-[#F26B4F] text-[#12355B]'
                    }`}
                  >
                    {item.step}
                  </span>
                  <span className="font-display text-xs font-bold text-[#12355B]">{item.label}</span>
                </div>
                <p className="text-[11px] text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. FORMULAIRE EN UNE SEULE COLONNE (Fond blanc opaque, aucun filigrane derrière les champs)
      ════════════════════════════════════════════════════════════════════════ */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 space-y-8 relative z-10">
        {globalError && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-medium"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F]" />
              <span>{globalError}</span>
            </div>
            {(globalError.includes('connecter') || globalError.includes('associée')) && (
              <Link
                to="/login"
                className="px-4 py-1.5 rounded-full bg-[#12355B] text-white font-bold text-xs shrink-0 text-center"
              >
                Se connecter
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* ── Groupe 1 : Parent ou responsable ── */}
          <Reveal variant="up">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  1. Parent ou responsable
                </h2>
                <p className="text-xs text-slate-600">
                  Vos coordonnées pour suivre la demande et organiser l’accompagnement.
                </p>
              </div>
            </div>

            {user && (
              <div className="p-4 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#0E7C86] text-white flex items-center justify-center font-bold text-sm shrink-0">
                  {user.first_name?.[0]}
                  {user.last_name?.[0]}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#12355B]">
                    {user.first_name} {user.last_name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {user.email} &bull; Compte connecté (coordonnées pré-remplies ci-dessous)
                  </p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-[#0E7C86] ml-auto shrink-0" />
              </div>
            )}

            <div className="space-y-4">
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
                <>
                  <div id="field-parent_email">
                    <label htmlFor="input-parent-email" className={labelCls}>
                      Adresse e-mail *
                    </label>
                    <input
                      id="input-parent-email"
                      type="email"
                      required
                      value={form.parent_email}
                      onChange={(e) => setField('parent_email', e.target.value)}
                      placeholder="votre@email.com"
                      className={inputCls(!!fieldErrors.parent_email)}
                    />
                    {fieldErrors.parent_email && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.parent_email}
                      </p>
                    )}
                  </div>

                  <div id="field-parent_password">
                    <label htmlFor="input-parent-password" className={labelCls}>
                      Mot de passe pour suivre le dossier (6 caractères min.) *
                    </label>
                    <input
                      id="input-parent-password"
                      type="password"
                      required
                      minLength={6}
                      value={form.parent_password}
                      onChange={(e) => setField('parent_password', e.target.value)}
                      placeholder="Minimum 6 caractères"
                      className={inputCls(!!fieldErrors.parent_password)}
                    />
                    {fieldErrors.parent_password && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.parent_password}
                      </p>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 pt-1">
                    Vous avez déjà un compte ?{' '}
                    <Link to="/login" className="text-[#0A6B74] font-bold hover:underline">
                      Se connecter
                    </Link>
                  </p>
                </>
              )}
            </div>
          </section>
          </Reveal>

          {/* ── Groupe 2 : Élève (collecte minimale pour protéger le mineur) ── */}
          <Reveal variant="up">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  2. Élève
                </h2>
                <p className="text-xs text-slate-600">
                  Renseignez les informations de l’élève afin de permettre un accompagnement adapté.
                </p>
              </div>
            </div>

            <div className="space-y-4">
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

              <div
                className="sm:col-span-2 rounded-2xl p-4 sm:p-5 space-y-3.5"
                style={{
                  backgroundColor: 'var(--jm-surface)',
                  border: '1px solid var(--jm-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--jm-border)' }}>
                  <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--jm-text)' }}>
                    Résidence actuelle de l&apos;élève
                  </span>
                  <span className="text-[11px] jm-apple-muted">
                    Distincte de la ville d&apos;origine ci-dessous
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="input-island" className={labelCls}>
                      Île (résidence actuelle) *
                    </label>
                    <select
                      id="input-island"
                      value={form.island}
                      onChange={(e) => setField('island', e.target.value)}
                      className="w-full jm-apple-input text-sm px-4 py-3"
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
                  <span className="font-normal text-slate-500">(facultatif)</span>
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
                  <span className="font-normal text-slate-500">(facultatif)</span>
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

              <div className="sm:col-span-2">
                <OriginCitySelector
                  originCityId={form.origin_city}
                  onChangeOriginCity={(id) => setField('origin_city', id)}
                  label="Île et ville d'origine de l'élève (Comores)"
                />
              </div>
            </div>
          </section>
          </Reveal>

          {/* ── Groupe 3 : Besoin ── */}
          <Reveal variant="up">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#FFB627]/25 text-[#12355B] flex items-center justify-center shrink-0">
                <BookMarked className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  3. Besoin pédagogique
                </h2>
                <p className="text-xs text-slate-600">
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
                        className={`px-4 py-2 rounded-full text-xs font-bold border-2 transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#0E7C86] text-white border-[#0E7C86] shadow-xs'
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
                <span className={labelCls}>Présentiel ou visio *</span>
                <div className="space-y-2">
                  {FORMAT_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const sel = form.format_preference === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setField('format_preference', opt.value)}
                        className={`w-full p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                          sel
                            ? 'border-[#0E7C86] bg-[#0E7C86]/10'
                            : 'border-slate-200 bg-[#F7FAFC] hover:border-[#0E7C86]/50'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#12355B]">
                          <Icon className={`w-4 h-4 ${sel ? 'text-[#0E7C86]' : 'text-slate-500'}`} />
                          <span>{opt.label}</span>
                        </span>
                        {sel && <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0" />}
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

              <div>
                <label htmlFor="input-availabilities" className={labelCls}>
                  Disponibilités{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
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
                  <span className="font-normal text-slate-500">(facultatif)</span>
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

              <div>
                <label htmlFor="input-urgency" className={labelCls}>
                  Degré d’urgence{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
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
          </Reveal>

          {/* ── Groupe 4 : Consentement ── */}
          <Reveal variant="scale">
          <section
            id="field-parental_consent"
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#F26B4F] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  4. Consentement parental
                </h2>
                <p className="text-xs text-slate-600">
                  Accord obligatoire pour l’accompagnement d’un élève mineur.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 space-y-3">
              <p className="text-xs text-[#12355B] leading-relaxed">
                En validant cette demande, vous autorisez l’inscription de l’élève et la mise en relation encadrée avec un mentor bénévole, conformément à notre{' '}
                <Link to="/charte-ethique" className="text-[#0A6B74] font-bold underline">
                  charte éthique et de protection des mineurs
                </Link>{' '}
                et à notre{' '}
                <Link to="/charte-ethique" className="text-[#0A6B74] font-bold underline">
                  politique de confidentialité
                </Link>
                .
              </p>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.parental_consent}
                  onChange={(e) => setField('parental_consent', e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0E7C86] focus:ring-[#0E7C86]"
                />
                <span className="text-xs sm:text-sm font-bold text-[#12355B] leading-snug">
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
          </Reveal>

          {/* ═══════════════════════════════════════════════════════════════════════
              5. BOUTON D'ENVOI UNIQUE ET BIEN VISIBLE
          ════════════════════════════════════════════════════════════════════════ */}
          <button
            type="submit"
            disabled={submitting}
            className="jm-btn-shine w-full py-4 px-6 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] disabled:opacity-50 text-white font-bold text-sm sm:text-base shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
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
        </form>

        {/* ═══════════════════════════════════════════════════════════════════════
            6. AIDE AUX FAMILLES
        ════════════════════════════════════════════════════════════════════════ */}
        <Reveal variant="up">
        <aside className="bg-[#F7FAFC] rounded-2xl border border-slate-200 p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#12355B]">
            <HelpCircle className="w-4 h-4 text-[#0E7C86] shrink-0" />
            <span>Besoin d’aide pour remplir le formulaire ?</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Si vous rencontrez une difficulté, notre équipe peut enregistrer la demande avec vous par téléphone, WhatsApp ou e-mail :
          </p>
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#12355B]">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Phone className="w-3.5 h-3.5 text-[#0E7C86]" />
              Téléphone / WhatsApp : À définir
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <Mail className="w-3.5 h-3.5 text-[#0E7C86]" />
              Email : À définir
            </span>
            <Link to="/contact" className="text-[#0A6B74] underline hover:text-[#12355B]">
              Page de contact &rarr;
            </Link>
          </div>
        </aside>
        </Reveal>
      </div>
    </div>
  );
};
