import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { Subject, DEFAULT_SUBJECTS } from '../../types';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  User,
  BookOpen,
  MapPin,
  Calendar,
  CheckCircle2,
  AlertCircle,
  HeartHandshake,
  Laptop,
  GraduationCap,
  Users,
  Mail,
  Phone,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  School,
  Briefcase,
  Home,
  FileText,
  HelpCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  Eye,
  PlusCircle,
  Check,
} from 'lucide-react';

const PUBLISHER_TYPES = [
  {
    value: 'ORGANIZATION',
    label: 'Organisation / Structure',
    desc: 'École, association, entreprise, collectivité…',
    icon: Building2,
  },
  {
    value: 'INDIVIDUAL',
    label: 'Particulier',
    desc: "Parent d'élève, citoyen, enseignant indépendant…",
    icon: User,
  },
] as const;

const ORGANIZATION_TYPES = [
  { value: 'PUBLIC_SCHOOL', label: 'École / Établissement public', icon: School },
  { value: 'PRIVATE_SCHOOL', label: 'Établissement scolaire privé', icon: School },
  { value: 'ASSOCIATION', label: 'Association / ONG / Collectif', icon: HeartHandshake },
  { value: 'ENTERPRISE', label: 'Entreprise / Mécénat', icon: Briefcase },
  { value: 'COMMUNITY', label: 'Collectivité locale / Mairie', icon: Building2 },
  { value: 'OTHER', label: 'Autre organisation', icon: Sparkles },
];

const INDIVIDUAL_ROLES = [
  { value: 'PARENT', label: "Parent d'élève / Famille", icon: Home },
  { value: 'STUDENT', label: 'Élève / Étudiant porteur de projet', icon: GraduationCap },
  { value: 'TEACHER', label: 'Enseignant indépendant', icon: BookOpen },
  { value: 'CITIZEN', label: 'Citoyen engagé / Autre', icon: Users },
];

const ISLANDS = [
  { value: 'Grande Comore (Ngazidja)', label: 'Grande Comore (Ngazidja)' },
  { value: 'Anjouan (Ndzuwani)', label: 'Anjouan (Ndzuwani)' },
  { value: 'Mohéli (Mwali)', label: 'Mohéli (Mwali)' },
  { value: 'Mayotte (Maore)', label: 'Mayotte (Maore)' },
  { value: 'Diaspora / International', label: 'Diaspora / International' },
];

const FORMATS = [
  { value: 'EITHER', label: 'Sur place ou à distance', shortLabel: 'Au choix', icon: Laptop },
  { value: 'IN_PERSON', label: 'Sur le terrain', shortLabel: 'Sur place', icon: MapPin },
  { value: 'REMOTE', label: 'À distance (visio)', shortLabel: 'À distance', icon: Laptop },
];

const SCHOOL_LEVELS = [
  'Primaire (CP à CM2)',
  'Collège (6e à 3e)',
  'Lycée (Seconde à Terminale)',
  'Tous niveaux',
  'Formation professionnelle',
];

const COMMITMENTS = [
  '1h par semaine',
  '1h30 par semaine',
  '2h par semaine',
  '3h par semaine',
  'Flexible (à définir)',
];

const EMPTY_FORM = {
  publisher_type: 'ORGANIZATION' as 'ORGANIZATION' | 'INDIVIDUAL',
  organization_type: 'PUBLIC_SCHOOL',
  individual_role: 'PARENT',
  published_by: '',
  organization_name: '',
  organization_description: '',
  contact_email: '',
  contact_phone: '',
  title: '',
  subject: 0,
  school_level: 'Collège (6e à 3e)',
  island: 'Grande Comore (Ngazidja)',
  city: '',
  format: 'EITHER',
  mentors_needed: 3,
  expected_commitment: '2h par semaine',
  description: '',
  presentation_full: '',
  prerequisites: '',
  steps_to_join: '',
  practical_details: '',
  benefits: '',
  intervention_zone_details: '',
  start_date: '',
  end_date: '',
  deadline: '',
  charter_accepted: false,
};

type FieldErrors = Record<string, string>;

const labelCls = 'block text-xs sm:text-sm font-semibold text-[#12355B] mb-1.5';
const inputCls = (hasError?: boolean) =>
  `w-full min-w-0 text-sm px-4 py-2.5 sm:py-3 rounded-xl bg-white text-[#12355B] placeholder-slate-400 border transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-[#F26B4F] focus:border-[#F26B4F] focus:ring-[#F26B4F]/20'
      : 'border-slate-200 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

export const PublishMissionPage: React.FC = () => {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [submitting, setSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [success, setSuccess] = useState(false);
  const [createdId, setCreatedId] = useState<number | null>(null);
  const [createdStatus, setCreatedStatus] = useState<string>('OPEN');
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  useEffect(() => {
    apiClient
      .get('/pedagogy/subjects/')
      .then((res) => {
        const list = extractResults<Subject>(res.data);
        if (list && list.length > 0) {
          setSubjects(list);
          setForm((f) => (f.subject ? f : { ...f, subject: list[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
    setForm((prev) => ({
      ...prev,
      contact_email: prev.contact_email || user.email || '',
      contact_phone: prev.contact_phone || user.phone || '',
      published_by: prev.published_by || fullName,
      city: prev.city || user.city || '',
    }));
  }, [user?.id]);

  const setField = (field: string, value: unknown) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const selectedSubjectName = useMemo(() => {
    const found = subjects.find((s) => s.id === form.subject);
    return found ? found.name : 'Matière à choisir';
  }, [subjects, form.subject]);

  const sectionStatus = useMemo(() => {
    const hasIdentity =
      form.publisher_type === 'ORGANIZATION'
        ? form.organization_name.trim().length >= 2
        : form.published_by.trim().length >= 2;
    const hasEmail = form.contact_email.trim().includes('@');
    const sec1 = hasIdentity && hasEmail;
    const sec2 =
      form.title.trim().length >= 6 && form.subject > 0 && form.city.trim().length >= 2;
    const sec3 = form.description.trim().length >= 20;
    const sec4 = form.charter_accepted;
    const doneCount = [sec1, sec2, sec3, sec4].filter(Boolean).length;
    return {
      sec1,
      sec2,
      sec3,
      sec4,
      doneCount,
      percent: Math.round((doneCount / 4) * 100),
    };
  }, [form]);

  const validateForm = (): FieldErrors => {
    const errors: FieldErrors = {};

    if (form.publisher_type === 'ORGANIZATION') {
      if (form.organization_name.trim().length < 2) {
        errors.organization_name = "Veuillez indiquer le nom de l'organisation ou de l'établissement.";
      }
    } else if (form.published_by.trim().length < 2) {
      errors.published_by = 'Veuillez indiquer votre nom complet.';
    }

    if (!form.contact_email.trim() || !form.contact_email.includes('@')) {
      errors.contact_email = 'Veuillez saisir une adresse e-mail de contact valide.';
    }

    if (form.title.trim().length < 6) {
      errors.title = 'Veuillez donner un titre descriptif (au moins 6 caractères).';
    }
    if (!form.subject || form.subject <= 0) {
      errors.subject = 'Veuillez choisir une matière concernée.';
    }
    if (form.city.trim().length < 2) {
      errors.city = 'Veuillez indiquer la ville ou la localité.';
    }
    if (form.description.trim().length < 20) {
      errors.description = 'Veuillez résumer la mission en au moins 20 caractères.';
    }
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      errors.end_date = 'La date de fin ne peut pas précéder la date de début.';
    }
    if (!form.charter_accepted) {
      errors.charter_accepted = 'Veuillez accepter la charte de publication responsable.';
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
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        publisher_type: form.publisher_type,
        organization_type: form.publisher_type === 'ORGANIZATION' ? form.organization_type : '',
        individual_role: form.publisher_type === 'INDIVIDUAL' ? form.individual_role : '',
        published_by:
          form.publisher_type === 'ORGANIZATION'
            ? form.published_by.trim() || form.organization_name.trim()
            : form.published_by.trim(),
        organization_name: form.organization_name.trim() || form.published_by.trim(),
        organization_description: form.organization_description.trim(),
        contact_email: form.contact_email.trim(),
        contact_phone: form.contact_phone.trim(),
        title: form.title.trim(),
        subject: form.subject,
        school_level: form.school_level,
        island: form.island,
        city: form.city.trim(),
        format: form.format,
        mentors_needed: form.mentors_needed,
        expected_commitment: form.expected_commitment,
        description: form.description.trim(),
        presentation_full: form.presentation_full.trim(),
        prerequisites: form.prerequisites.trim(),
        steps_to_join: form.steps_to_join.trim(),
        practical_details: form.practical_details.trim(),
        benefits: form.benefits.trim(),
        intervention_zone_details: form.intervention_zone_details.trim(),
        activity_type: 'Soutien scolaire & Tutorat',
        target_public: `Élèves – ${form.school_level}`,
        status: 'OPEN',
      };
      if (form.start_date) payload.start_date = form.start_date;
      if (form.end_date) payload.end_date = form.end_date;
      if (form.deadline) payload.deadline = form.deadline;

      const res = await apiClient.post('/volunteering/missions/', payload);
      setCreatedId(res.data.id);
      setCreatedStatus(res.data.status || 'OPEN');
      setSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      setGlobalError(formatApiError(err, 'Une erreur est survenue. Vérifiez les champs et réessayez.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetNew = () => {
    setForm({
      ...EMPTY_FORM,
      subject: subjects[0]?.id || 0,
      contact_email: user?.email || '',
      contact_phone: user?.phone || '',
      published_by: user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '',
      city: user?.city || '',
    });
    setFieldErrors({});
    setGlobalError('');
    setCreatedId(null);
    setSuccess(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const publisherDisplay =
    form.publisher_type === 'ORGANIZATION'
      ? form.organization_name.trim() || 'Votre établissement / association'
      : form.published_by.trim() || 'Votre nom';

  const formatMeta = FORMATS.find((f) => f.value === form.format) || FORMATS[0];

  if (success) {
    return (
      <div>
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-14 bg-[#F7FAFC]">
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
                  {createdStatus === 'PENDING' ? 'Mission enregistrée !' : 'Mission publiée !'}
                </h1>
                <p className="text-slate-600 text-sm leading-relaxed">
                  {createdStatus === 'PENDING'
                    ? 'Votre appel à bénévoles est enregistré et transmis à notre équipe de coordination. Il sera mis en ligne dès validation (sous 24h).'
                    : 'Votre appel à bénévoles est désormais enregistré sur JeMentore. Notre équipe de coordination le relit sous 24h pour maximiser sa visibilité.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 text-left space-y-1.5 text-xs">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-[11px]">
                  {selectedSubjectName}
                </span>
                <div className="font-bold text-sm text-[#12355B]">{form.title}</div>
                <div className="text-slate-600">
                  {form.city} • {form.island} • {form.mentors_needed} mentor{form.mentors_needed > 1 ? 's' : ''}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 text-xs text-[#12355B] font-medium">
                Un e-mail récapitulatif a été envoyé à <strong>{form.contact_email}</strong>.
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                {createdId && createdStatus !== 'PENDING' && (
                  <Link
                    to={`/missions/${createdId}`}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-md transition-all"
                  >
                    <span>Voir la fiche</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
                <Link
                  to="/missions"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-sm transition-all"
                >
                  <span>Toutes les missions</span>
                </Link>
              </div>

              <button
                type="button"
                onClick={handleResetNew}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A6B74] hover:underline cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Publier une autre mission</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const renderMissionPreviewCard = () => (
    <article className="bg-white rounded-3xl border border-slate-200 border-t-4 border-t-[#0E7C86] shadow-sm overflow-hidden flex flex-col">
      <div className="p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
            {selectedSubjectName}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#12355B]/10 text-[#12355B]">
            <Laptop className="w-3 h-3" />
            <span>{formatMeta.shortLabel}</span>
          </span>
        </div>

        <h3 className="font-display font-bold text-[#12355B] text-base leading-snug break-words">
          {form.title.trim() || 'Titre de votre mission (ex : Tutorat en Mathématiques)'}
        </h3>

        <div className="text-[11px] text-slate-600 font-medium">
          Par <span className="text-[#0A6B74] font-semibold">{publisherDisplay}</span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 break-words">
          {form.description.trim() ||
            'Votre résumé apparaîtra ici pour présenter clairement le besoin aux mentors bénévoles.'}
        </p>

        <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2 text-[#12355B] font-medium">
            <MapPin className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
            <span className="truncate">
              {form.city.trim() ? `${form.city.trim()} • ` : ''}
              {form.island}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-[#F26B4F] shrink-0" />
            <span>
              Rythme : <strong className="text-[#12355B]">{form.expected_commitment}</strong>
            </span>
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
            <span>
              Niveau : <strong className="text-[#12355B]">{form.school_level}</strong>
            </span>
            <span className="font-semibold text-[#0A6B74]">
              {form.mentors_needed} mentor{form.mentors_needed > 1 ? 's' : ''} visé{form.mentors_needed > 1 ? 's' : ''}
            </span>
          </div>
        </div>
      </div>

      <div className="px-5 py-3 bg-[#F7FAFC] border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Statut à la publication :</span>
        <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          Mission ouverte
        </span>
      </div>
    </article>
  );

  const overviewSteps = [
    { num: 1, href: '#section-publiant', title: 'Publiant', desc: 'Structure ou particulier', done: sectionStatus.sec1 },
    { num: 2, href: '#section-mission', title: 'La mission', desc: 'Matière, niveau & lieu', done: sectionStatus.sec2 },
    { num: 3, href: '#section-contenu', title: 'Descriptif', desc: 'Résumé & détails', done: sectionStatus.sec3 },
    { num: 4, href: '#section-calendrier', title: 'Validation', desc: 'Dates & charte éthique', done: sectionStatus.sec4 },
  ];

  return (
    <div className="bg-[#F7FAFC] pb-16 overflow-x-clip">
      {/* 1. En-tête JeMentore */}
      <section className="bg-[#12355B] text-white border-b-2 border-[#0E7C86]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-10 sm:pb-12 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#FFB627]">
              Publication gratuite &bull; Réseau JeMentore
            </p>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-slate-200">
              <span>Avancement :</span>
              <strong className="text-[#FFB627]">{sectionStatus.doneCount}/4 étapes</strong>
            </div>
          </div>

          <div className="max-w-3xl space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.5rem] font-bold tracking-tight leading-tight">
              Publier une mission de bénévolat
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Établissements scolaires, associations ou parents : décrivez votre besoin en quelques minutes et mobilisez gratuitement nos mentors bénévoles.
            </p>
          </div>

          {/* Repères rapides cliquables */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
            {overviewSteps.map((step) => (
              <a
                key={step.num}
                href={step.href}
                className={`border rounded-2xl p-3 transition-colors ${
                  step.done
                    ? 'bg-emerald-500/15 border-emerald-400/35 hover:bg-emerald-500/20'
                    : 'bg-white/10 border-white/15 hover:bg-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                        step.done ? 'bg-emerald-400 text-[#12355B]' : 'bg-[#FFB627] text-[#12355B]'
                      }`}
                    >
                      {step.done ? <Check className="w-3 h-3 stroke-[3]" /> : step.num}
                    </span>
                    <span className="font-display text-xs font-bold text-white truncate">
                      {step.title}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-200 leading-snug truncate">{step.desc}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Corps principal responsive : Formulaire (gauche) + Aperçu & Suivi sticky (droite sur lg+) */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 relative z-10">
        {globalError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-sm flex items-start gap-2.5 font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F] mt-0.5" />
            <span>{globalError}</span>
          </div>
        )}

        {/* Barre mobile/tablette d'aperçu rapide */}
        <div className="lg:hidden mb-6 bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-1 flex-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#12355B]">
                <span>Progression du dossier</span>
                <span className="text-[#0A6B74]">{sectionStatus.percent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#12355B] to-[#0E7C86] transition-all duration-300"
                  style={{ width: `${sectionStatus.percent}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowMobilePreview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F7FAFC] text-[#12355B] text-xs font-bold shrink-0 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#0E7C86]" />
              <span>{showMobilePreview ? 'Masquer aperçu' : 'Aperçu'}</span>
            </button>
          </div>
          {showMobilePreview && <div className="pt-2">{renderMissionPreviewCard()}</div>}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 xl:gap-8 items-start">
          {/* Colonne Formulaire */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-6">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* ── Groupe 1 : Qui publie ? ── */}
              <section
                id="section-publiant"
                className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B]">
                        1. Qui publie cette mission ?
                      </h2>
                      <p className="text-xs text-slate-600">
                        Profil du porteur et coordonnées de coordination.
                      </p>
                    </div>
                  </div>
                  {sectionStatus.sec1 && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complet
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <span className={labelCls}>Vous publiez en tant que *</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {PUBLISHER_TYPES.map((pt) => {
                        const Icon = pt.icon;
                        const selected = form.publisher_type === pt.value;
                        return (
                          <button
                            key={pt.value}
                            type="button"
                            onClick={() => setField('publisher_type', pt.value)}
                            className={`p-3.5 sm:p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 cursor-pointer ${
                              selected
                                ? 'border-[#0E7C86] bg-[#0E7C86]/10'
                                : 'border-slate-200 bg-[#F7FAFC] hover:border-[#0E7C86]/40'
                            }`}
                          >
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-[#0E7C86] text-white'
                                  : 'bg-white text-slate-500 border border-slate-200'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-[#12355B] text-xs sm:text-sm">
                                {pt.label}
                              </div>
                              <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                {pt.desc}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {form.publisher_type === 'ORGANIZATION' ? (
                    <>
                      <div>
                        <span className={labelCls}>Type de structure *</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                          {ORGANIZATION_TYPES.map((ot) => {
                            const Icon = ot.icon;
                            const sel = form.organization_type === ot.value;
                            return (
                              <button
                                key={ot.value}
                                type="button"
                                onClick={() => setField('organization_type', ot.value)}
                                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                                  sel
                                    ? 'border-[#12355B] bg-[#12355B] text-white'
                                    : 'border-slate-200 bg-[#F7FAFC] text-[#12355B] hover:border-[#12355B]/40'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="leading-tight">{ot.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div id="field-organization_name">
                          <label htmlFor="input-org-name" className={labelCls}>
                            Nom de l’organisation / établissement *
                          </label>
                          <input
                            id="input-org-name"
                            type="text"
                            required
                            maxLength={150}
                            value={form.organization_name}
                            onChange={(e) => setField('organization_name', e.target.value)}
                            placeholder="Ex : Collège de Moroni Sud"
                            className={inputCls(!!fieldErrors.organization_name)}
                          />
                          {fieldErrors.organization_name && (
                            <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                              {fieldErrors.organization_name}
                            </p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="input-referent" className={labelCls}>
                            Nom du référent{' '}
                            <span className="font-normal text-slate-500">(facultatif)</span>
                          </label>
                          <input
                            id="input-referent"
                            type="text"
                            maxLength={150}
                            value={form.published_by}
                            onChange={(e) => setField('published_by', e.target.value)}
                            placeholder="Ex : Mme Fatima Bacar, Directrice"
                            className={inputCls(false)}
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <span className={labelCls}>Votre rôle *</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {INDIVIDUAL_ROLES.map((ir) => {
                            const Icon = ir.icon;
                            const sel = form.individual_role === ir.value;
                            return (
                              <button
                                key={ir.value}
                                type="button"
                                onClick={() => setField('individual_role', ir.value)}
                                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                                  sel
                                    ? 'border-[#0E7C86] bg-[#0E7C86] text-white'
                                    : 'border-slate-200 bg-[#F7FAFC] text-[#12355B] hover:border-[#0E7C86]/40'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="leading-tight">{ir.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div id="field-published_by">
                        <label htmlFor="input-published-by" className={labelCls}>
                          Votre nom et prénom *
                        </label>
                        <input
                          id="input-published-by"
                          type="text"
                          required
                          maxLength={150}
                          value={form.published_by}
                          onChange={(e) => setField('published_by', e.target.value)}
                          placeholder="Ex : Hamid Abdou"
                          className={inputCls(!!fieldErrors.published_by)}
                        />
                        {fieldErrors.published_by && (
                          <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                            {fieldErrors.published_by}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div id="field-contact_email">
                      <label htmlFor="input-contact-email" className={labelCls}>
                        Adresse e-mail de contact *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="input-contact-email"
                          type="email"
                          required
                          value={form.contact_email}
                          onChange={(e) => setField('contact_email', e.target.value)}
                          placeholder="contact@exemple.km"
                          className={inputCls(!!fieldErrors.contact_email) + ' pl-10'}
                        />
                      </div>
                      {fieldErrors.contact_email && (
                        <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                          {fieldErrors.contact_email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="input-contact-phone" className={labelCls}>
                        Téléphone / WhatsApp{' '}
                        <span className="font-normal text-slate-500">(facultatif)</span>
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="input-contact-phone"
                          type="tel"
                          maxLength={50}
                          value={form.contact_phone}
                          onChange={(e) => setField('contact_phone', e.target.value)}
                          placeholder="Ex : +269 321 00 00"
                          className={inputCls(false) + ' pl-10'}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* ── Groupe 2 : La mission ── */}
              <section
                id="section-mission"
                className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B]">
                        2. Cadrage de la mission
                      </h2>
                      <p className="text-xs text-slate-600">
                        Matière, niveau, localisation et format d&apos;intervention.
                      </p>
                    </div>
                  </div>
                  {sectionStatus.sec2 && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complet
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div id="field-title">
                    <label htmlFor="input-mission-title" className={labelCls}>
                      Titre de la mission *
                    </label>
                    <input
                      id="input-mission-title"
                      type="text"
                      required
                      maxLength={255}
                      value={form.title}
                      onChange={(e) => setField('title', e.target.value)}
                      placeholder="Ex : Tutorat en Mathématiques pour collégiens de 3ème"
                      className={inputCls(!!fieldErrors.title)}
                    />
                    {fieldErrors.title && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.title}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div id="field-subject">
                      <label htmlFor="input-mission-subject" className={labelCls}>
                        Matière concernée *
                      </label>
                      <select
                        id="input-mission-subject"
                        value={form.subject}
                        onChange={(e) => setField('subject', Number(e.target.value))}
                        required
                        className={inputCls(!!fieldErrors.subject)}
                      >
                        <option value={0}>— Choisir une matière —</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.subject && (
                        <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                          {fieldErrors.subject}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="input-mission-level" className={labelCls}>
                        Niveau scolaire *
                      </label>
                      <select
                        id="input-mission-level"
                        value={form.school_level}
                        onChange={(e) => setField('school_level', e.target.value)}
                        className={inputCls(false)}
                      >
                        {SCHOOL_LEVELS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="input-mission-island" className={labelCls}>
                        Île / Zone *
                      </label>
                      <select
                        id="input-mission-island"
                        value={form.island}
                        onChange={(e) => setField('island', e.target.value)}
                        className={inputCls(false)}
                      >
                        {ISLANDS.map((i) => (
                          <option key={i.value} value={i.value}>
                            {i.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div id="field-city">
                      <label htmlFor="input-mission-city" className={labelCls}>
                        Ville / Localité *
                      </label>
                      <input
                        id="input-mission-city"
                        type="text"
                        required
                        maxLength={100}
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

                  <div>
                    <span className={labelCls}>Format d&apos;accompagnement *</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {FORMATS.map((f) => {
                        const Icon = f.icon;
                        const sel = form.format === f.value;
                        return (
                          <button
                            key={f.value}
                            type="button"
                            onClick={() => setField('format', f.value)}
                            className={`p-3 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                              sel
                                ? 'border-[#0E7C86] bg-[#0E7C86]/10'
                                : 'border-slate-200 bg-[#F7FAFC] hover:border-[#0E7C86]/40'
                            }`}
                          >
                            <span className="flex items-center gap-2 text-xs font-semibold text-[#12355B]">
                              <Icon className={`w-4 h-4 shrink-0 ${sel ? 'text-[#0E7C86]' : 'text-slate-500'}`} />
                              <span className="leading-tight">{f.label}</span>
                            </span>
                            {sel && <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    <div>
                      <label htmlFor="input-commitment" className={labelCls}>
                        Engagement hebdomadaire{' '}
                        <span className="font-normal text-slate-500">(facultatif)</span>
                      </label>
                      <select
                        id="input-commitment"
                        value={form.expected_commitment}
                        onChange={(e) => setField('expected_commitment', e.target.value)}
                        className={inputCls(false)}
                      >
                        {COMMITMENTS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className={labelCls}>Bénévoles recherchés *</span>
                      <div className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F7FAFC]">
                        <button
                          type="button"
                          onClick={() => setField('mentors_needed', Math.max(1, form.mentors_needed - 1))}
                          aria-label="Diminuer le nombre de bénévoles"
                          className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#12355B] hover:border-[#0E7C86] flex items-center justify-center font-bold text-base cursor-pointer"
                        >
                          −
                        </button>
                        <div className="text-center">
                          <span className="font-display text-lg font-bold text-[#12355B]">
                            {form.mentors_needed}
                          </span>{' '}
                          <span className="text-xs text-slate-600">
                            bénévole{form.mentors_needed > 1 ? 's' : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setField('mentors_needed', Math.min(20, form.mentors_needed + 1))}
                          aria-label="Augmenter le nombre de bénévoles"
                          className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#12355B] hover:border-[#0E7C86] flex items-center justify-center font-bold text-base cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* ── Groupe 3 : Contenu de la mission ── */}
              <section
                id="section-contenu"
                className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#FFB627]/25 text-[#12355B] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B]">
                        3. Descriptif de la mission
                      </h2>
                      <p className="text-xs text-slate-600">
                        Seul le résumé est requis ; ajoutez des détails pratiques si vous le souhaitez.
                      </p>
                    </div>
                  </div>
                  {sectionStatus.sec3 && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Complet
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div id="field-description">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label htmlFor="input-description" className={labelCls + ' mb-0'}>
                        Résumé de la mission *
                      </label>
                      <span
                        className={`text-[11px] font-semibold ${
                          form.description.trim().length >= 20 ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {form.description.trim().length}/20 min.
                      </span>
                    </div>
                    <textarea
                      id="input-description"
                      required
                      rows={3}
                      value={form.description}
                      onChange={(e) => setField('description', e.target.value)}
                      placeholder="Ex : Accompagnement 1h30/semaine en mathématiques pour un groupe d'élèves de 3ème au collège."
                      className={inputCls(!!fieldErrors.description) + ' resize-y'}
                    />
                    {fieldErrors.description && (
                      <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                        {fieldErrors.description}
                      </p>
                    )}
                  </div>

                  {/* Bloc dépliable pour les détails complémentaires */}
                  <div className="rounded-2xl border border-slate-200 bg-[#F7FAFC] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowOptionalDetails((v) => !v)}
                      aria-expanded={showOptionalDetails}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-xs sm:text-sm font-bold text-[#12355B]">
                          Détails complémentaires pour les mentors (facultatif)
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Présentation longue, pré-requis, zone exacte, horaires et apports
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0A6B74] shrink-0">
                        <span>{showOptionalDetails ? 'Masquer' : 'Ajouter'}</span>
                        {showOptionalDetails ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>

                    {showOptionalDetails && (
                      <div className="p-4 sm:p-5 border-t border-slate-200 bg-white space-y-4">
                        <div>
                          <label htmlFor="input-presentation-full" className={labelCls}>
                            Présentation détaillée de la mission
                          </label>
                          <textarea
                            id="input-presentation-full"
                            rows={4}
                            value={form.presentation_full}
                            onChange={(e) => setField('presentation_full', e.target.value)}
                            placeholder="Contexte de votre structure ou famille, objectifs de l'accompagnement…"
                            className={inputCls(false) + ' resize-y'}
                          />
                        </div>

                        {form.publisher_type === 'ORGANIZATION' && (
                          <div>
                            <label htmlFor="input-org-description" className={labelCls}>
                              Présentation de votre structure
                            </label>
                            <textarea
                              id="input-org-description"
                              rows={2}
                              value={form.organization_description}
                              onChange={(e) => setField('organization_description', e.target.value)}
                              placeholder="En quelques mots, votre établissement ou association…"
                              className={inputCls(false) + ' resize-y'}
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="input-prerequisites" className={labelCls}>
                              Pré-requis pour le bénévole
                            </label>
                            <input
                              id="input-prerequisites"
                              type="text"
                              value={form.prerequisites}
                              onChange={(e) => setField('prerequisites', e.target.value)}
                              placeholder="Ex : À l'aise en niveau collège"
                              className={inputCls(false)}
                            />
                          </div>

                          <div>
                            <label htmlFor="input-zone-details" className={labelCls}>
                              Précisions sur le lieu / zone
                            </label>
                            <input
                              id="input-zone-details"
                              type="text"
                              value={form.intervention_zone_details}
                              onChange={(e) => setField('intervention_zone_details', e.target.value)}
                              placeholder="Ex : Quartier Oasis, salle associative ou visio"
                              className={inputCls(false)}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="input-practical-details" className={labelCls}>
                              Précisions pratiques (horaires, matériel…)
                            </label>
                            <input
                              id="input-practical-details"
                              type="text"
                              value={form.practical_details}
                              onChange={(e) => setField('practical_details', e.target.value)}
                              placeholder="Ex : Mercredi 15h–16h30, manuels fournis"
                              className={inputCls(false)}
                            />
                          </div>

                          <div>
                            <label htmlFor="input-benefits" className={labelCls}>
                              Apports pour le bénévole
                            </label>
                            <input
                              id="input-benefits"
                              type="text"
                              value={form.benefits}
                              onChange={(e) => setField('benefits', e.target.value)}
                              placeholder="Ex : Attestation, appui pédagogique"
                              className={inputCls(false)}
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="input-steps-to-join" className={labelCls}>
                            Étapes pour rejoindre la mission
                          </label>
                          <textarea
                            id="input-steps-to-join"
                            rows={2}
                            value={form.steps_to_join}
                            onChange={(e) => setField('steps_to_join', e.target.value)}
                            placeholder="Ex : 1. Premier échange téléphonique 2. Présentation de l'élève 3. Démarrage des séances"
                            className={inputCls(false) + ' resize-y'}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* ── Groupe 4 : Calendrier & charte ── */}
              <section
                id="section-calendrier"
                className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5 scroll-mt-24"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#F26B4F] flex items-center justify-center shrink-0">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B]">
                        4. Calendrier &amp; charte éthique
                      </h2>
                      <p className="text-xs text-slate-600">
                        Toutes les dates sont facultatives et aident les mentors à s&apos;organiser.
                      </p>
                    </div>
                  </div>
                  {sectionStatus.sec4 && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Signée
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="input-start-date" className={labelCls}>
                        Début souhaité
                      </label>
                      <input
                        id="input-start-date"
                        type="date"
                        value={form.start_date}
                        onChange={(e) => setField('start_date', e.target.value)}
                        className={inputCls(false)}
                      />
                    </div>

                    <div id="field-end_date">
                      <label htmlFor="input-end-date" className={labelCls}>
                        Fin prévue
                      </label>
                      <input
                        id="input-end-date"
                        type="date"
                        value={form.end_date}
                        onChange={(e) => setField('end_date', e.target.value)}
                        className={inputCls(!!fieldErrors.end_date)}
                      />
                      {fieldErrors.end_date && (
                        <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                          {fieldErrors.end_date}
                        </p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="input-deadline" className={labelCls}>
                        Clôture candidatures
                      </label>
                      <input
                        id="input-deadline"
                        type="date"
                        value={form.deadline}
                        onChange={(e) => setField('deadline', e.target.value)}
                        className={inputCls(false)}
                      />
                    </div>
                  </div>

                  {/* Charte */}
                  <div
                    id="field-charter_accepted"
                    className="p-4 sm:p-5 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 space-y-3"
                  >
                    <div className="flex items-center gap-2 font-bold text-[#12355B] text-xs sm:text-sm">
                      <ShieldCheck className="w-4 h-4 text-[#0E7C86] shrink-0" />
                      <span>Charte de publication responsable</span>
                    </div>
                    <p className="text-xs text-[#12355B] leading-relaxed">
                      En publiant cette mission, vous certifiez l’exactitude des informations transmises et vous engagez à accueillir les bénévoles dans le respect de notre{' '}
                      <Link to="/charte-ethique" className="text-[#0A6B74] font-bold underline">
                        charte éthique et de protection des mineurs
                      </Link>{' '}
                      et de notre{' '}
                      <Link to="/charte-ethique" className="text-[#0A6B74] font-bold underline">
                        politique de confidentialité
                      </Link>
                      .
                    </p>

                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.charter_accepted}
                        onChange={(e) => setField('charter_accepted', e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#0E7C86] focus:ring-[#0E7C86]"
                      />
                      <span className="text-xs sm:text-sm font-bold text-[#12355B] leading-snug">
                        J’accepte la charte de publication et de protection des mineurs. *
                      </span>
                    </label>

                    {fieldErrors.charter_accepted && (
                      <p className="text-xs font-semibold text-[#D95338]" role="alert">
                        {fieldErrors.charter_accepted}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Bouton d'envoi */}
              <button
                type="submit"
                disabled={submitting}
                className="jm-btn-shine w-full py-4 px-6 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] disabled:opacity-50 text-white font-bold text-sm sm:text-base shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Publication en cours…</span>
                  </>
                ) : (
                  <>
                    <HeartHandshake className="w-5 h-5" />
                    <span>Publier la mission gratuitement</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Colonne Droite Sticky (Desktop lg+) : Aperçu temps réel + Progression + Aide */}
          <aside className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="hidden lg:block space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#12355B]">
                  <Eye className="w-3.5 h-3.5 text-[#0E7C86]" />
                  Aperçu en direct
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  Tel que vu par les mentors
                </span>
              </div>
              {renderMissionPreviewCard()}
            </div>

            {/* Progression & Checklist */}
            <div className="hidden lg:block bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#12355B]">
                  <span>Préparation de l&apos;annonce</span>
                  <span className="text-[#0A6B74]">{sectionStatus.percent}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#12355B] via-[#0E7C86] to-[#FFB627] transition-all duration-300"
                    style={{ width: `${sectionStatus.percent}%` }}
                  />
                </div>
              </div>

              <ul className="space-y-2 text-xs">
                {overviewSteps.map((s) => (
                  <li key={s.num}>
                    <a
                      href={s.href}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl hover:bg-slate-50 transition-colors"
                    >
                      <span className="font-semibold text-[#12355B]">
                        {s.num}. {s.title}
                      </span>
                      {s.done ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Prêt
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">À compléter</span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Encart d'aide */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center shrink-0">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-display font-bold text-sm text-[#12355B]">
                    Besoin d’aide pour rédiger ?
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Notre équipe pédagogique peut vous aider à formuler votre besoin ou vérifier votre annonce.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  to="/contact"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Nous contacter</span>
                </Link>
                <Link
                  to="/missions"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <span>Voir les missions</span>
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
