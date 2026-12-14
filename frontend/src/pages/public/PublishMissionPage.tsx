import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { Subject, DEFAULT_SUBJECTS } from '../../types';
import { Reveal } from '../../components/Reveal';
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
  { value: 'EITHER', label: 'Sur place ou à distance', icon: Laptop },
  { value: 'IN_PERSON', label: 'Sur le terrain uniquement', icon: MapPin },
  { value: 'REMOTE', label: 'À distance (visio)', icon: Laptop },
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

const OVERVIEW_STEPS = [
  { num: 1, href: '#section-publiant', title: 'Qui publie ?', desc: 'Structure ou particulier' },
  { num: 2, href: '#section-mission', title: 'La mission', desc: 'Matière, niveau, lieu' },
  { num: 3, href: '#section-contenu', title: 'Contenu', desc: 'Besoin et cadre pratique' },
  { num: 4, href: '#section-calendrier', title: 'Validation', desc: 'Dates, charte & envoi' },
];

const EMPTY_FORM = {
  publisher_type: 'ORGANIZATION' as 'ORGANIZATION' | 'INDIVIDUAL',
  organization_type: 'PUBLIC_SCHOOL',
  individual_role: 'PARENT',
  published_by: '',
  organization_name: '',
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
  `w-full text-sm px-4 py-3 rounded-xl bg-white text-[#12355B] placeholder-slate-400 border transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-[#F26B4F] focus:border-[#F26B4F] focus:ring-[#F26B4F]/20'
      : 'border-slate-200 focus:border-[#0E7C86] focus:ring-[#0E7C86]/20'
  }`;

export const PublishMissionPage: React.FC = () => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [submitting, setSubmitting] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [success, setSuccess] = useState(false);
  const [createdId, setCreatedId] = useState<number | null>(null);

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
          setForm((f) => (f.subject ? f : { ...f, subject: list[0].id }));
        }
      })
      .catch(() => {});
  }, []);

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
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      setSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      setGlobalError(formatApiError(err, 'Une erreur est survenue. Vérifiez les champs et réessayez.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div>
        <div className="bg-[#12355B] h-[74px] w-full" aria-hidden="true" />
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-14">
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
                Mission publiée !
              </h1>
              <p className="text-slate-600 text-sm leading-relaxed">
                Votre appel à bénévoles a bien été enregistré et est visible sur la plateforme. Notre équipe de coordination le vérifiera sous 24 heures.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 text-xs sm:text-sm text-[#12355B] font-medium">
              Un e-mail récapitulatif est associé à l’adresse <strong>{form.contact_email}</strong>.
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              {createdId && (
                <Link
                  to={`/missions/${createdId}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-md transition-all"
                >
                  <span>Voir la mission</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
              <Link
                to="/missions"
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-sm transition-all"
              >
                <span>Toutes les missions</span>
              </Link>
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  const publisherDisplay =
    form.publisher_type === 'ORGANIZATION'
      ? form.organization_name.trim() || 'À préciser'
      : form.published_by.trim() || 'À préciser';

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
            <span>Publication gratuite • Réseau JeMentore</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Publier une mission de bénévolat
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            Établissements scolaires, associations ou parents : décrivez votre besoin sur cette page. Tous les champs sont accessibles directement ci-dessous pour mobiliser un tuteur bénévole gratuitement.
          </p>

          {/* Repères rapides cliquables */}
          <div className="pt-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-3">
              Accès rapide aux 4 parties du formulaire
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {OVERVIEW_STEPS.map((step) => (
                <a
                  key={step.num}
                  href={step.href}
                  className="bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-3 transition-colors"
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
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Formulaire complet exposé en une colonne (aucun filigrane derrière les champs) */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-10 space-y-8 relative z-10">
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
          {/* ── Groupe 1 : Qui publie ? ── */}
          <Reveal variant="up">
          <section
            id="section-publiant"
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5 scroll-mt-24"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#12355B]/10 text-[#12355B] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  1. Qui publie cette mission ?
                </h2>
                <p className="text-xs text-slate-600">
                  Choisissez votre profil et indiquez un contact pour la coordination.
                </p>
              </div>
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
                        className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 cursor-pointer ${
                          selected
                            ? 'border-[#0E7C86] bg-[#0E7C86]/10'
                            : 'border-slate-200 bg-[#F7FAFC] hover:border-[#0E7C86]/40'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            selected ? 'bg-[#0E7C86] text-white' : 'bg-white text-slate-500 border border-slate-200'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#12355B] text-xs sm:text-sm">{pt.label}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">{pt.desc}</div>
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ORGANIZATION_TYPES.map((ot) => {
                        const Icon = ot.icon;
                        const sel = form.organization_type === ot.value;
                        return (
                          <button
                            key={ot.value}
                            type="button"
                            onClick={() => setField('organization_type', ot.value)}
                            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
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

                  <div id="field-organization_name">
                    <label htmlFor="input-org-name" className={labelCls}>
                      Nom de l’organisation ou établissement *
                    </label>
                    <input
                      id="input-org-name"
                      type="text"
                      required
                      value={form.organization_name}
                      onChange={(e) => setField('organization_name', e.target.value)}
                      placeholder="Ex : Collège de Moroni Sud, Association Éducation+"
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
                      value={form.published_by}
                      onChange={(e) => setField('published_by', e.target.value)}
                      placeholder="Ex : Mme Fatima Bacar, Directrice"
                      className={inputCls(false)}
                    />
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

              <div id="field-contact_email">
                <label htmlFor="input-contact-email" className={labelCls}>
                  Adresse e-mail de contact *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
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
                  Téléphone ou WhatsApp{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <input
                    id="input-contact-phone"
                    type="tel"
                    value={form.contact_phone}
                    onChange={(e) => setField('contact_phone', e.target.value)}
                    placeholder="Ex : +269 321 00 00"
                    className={inputCls(false) + ' pl-10'}
                  />
                </div>
              </div>
            </div>
          </section>
          </Reveal>

          {/* ── Groupe 2 : La mission ── */}
          <Reveal variant="up">
          <section
            id="section-mission"
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5 scroll-mt-24"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  2. La mission
                </h2>
                <p className="text-xs text-slate-600">
                  Les informations principales affichées aux bénévoles.
                </p>
              </div>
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

              <div>
                <span className={labelCls}>Présentiel ou visio *</span>
                <div className="space-y-2">
                  {FORMATS.map((f) => {
                    const Icon = f.icon;
                    const sel = form.format === f.value;
                    return (
                      <button
                        key={f.value}
                        type="button"
                        onClick={() => setField('format', f.value)}
                        className={`w-full p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                          sel
                            ? 'border-[#0E7C86] bg-[#0E7C86]/10'
                            : 'border-slate-200 bg-[#F7FAFC] hover:border-[#0E7C86]/40'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#12355B]">
                          <Icon className={`w-4 h-4 ${sel ? 'text-[#0E7C86]' : 'text-slate-500'}`} />
                          <span>{f.label}</span>
                        </span>
                        {sel && <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="input-commitment" className={labelCls}>
                  Engagement hebdomadaire souhaité{' '}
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
                <span className={labelCls}>Nombre de bénévoles recherchés *</span>
                <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-slate-200 bg-[#F7FAFC]">
                  <button
                    type="button"
                    onClick={() => setField('mentors_needed', Math.max(1, form.mentors_needed - 1))}
                    aria-label="Diminuer le nombre de bénévoles"
                    className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-[#12355B] hover:border-[#0E7C86] flex items-center justify-center font-bold text-lg cursor-pointer"
                  >
                    −
                  </button>
                  <div className="text-center">
                    <span className="font-display text-2xl font-bold text-[#12355B]">
                      {form.mentors_needed}
                    </span>
                    <span className="text-xs text-slate-600 block">
                      bénévole{form.mentors_needed > 1 ? 's' : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setField('mentors_needed', Math.min(20, form.mentors_needed + 1))}
                    aria-label="Augmenter le nombre de bénévoles"
                    className="w-10 h-10 rounded-xl bg-white border border-slate-200 text-[#12355B] hover:border-[#0E7C86] flex items-center justify-center font-bold text-lg cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </section>
          </Reveal>

          {/* ── Groupe 3 : Contenu de la mission ── */}
          <Reveal variant="up">
          <section
            id="section-contenu"
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5 scroll-mt-24"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#FFB627]/25 text-[#12355B] flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  3. Contenu & informations pratiques
                </h2>
                <p className="text-xs text-slate-600">
                  Seul le résumé est obligatoire. Les champs complémentaires aident les candidats à se projeter.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div id="field-description">
                <label htmlFor="input-description" className={labelCls}>
                  Résumé de la mission (20 caractères min.) *
                </label>
                <textarea
                  id="input-description"
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setField('description', e.target.value)}
                  placeholder="Ex : Accompagnement 1h30/semaine en mathématiques pour un groupe d'élèves de 3ème au collège."
                  className={inputCls(!!fieldErrors.description) + ' resize-none'}
                />
                {fieldErrors.description && (
                  <p className="mt-1.5 text-xs font-medium text-[#D95338]" role="alert">
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="input-presentation-full" className={labelCls}>
                  Présentation complète{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <textarea
                  id="input-presentation-full"
                  rows={4}
                  value={form.presentation_full}
                  onChange={(e) => setField('presentation_full', e.target.value)}
                  placeholder="Contexte de votre structure ou famille, objectifs de l'accompagnement…"
                  className={inputCls(false) + ' resize-none'}
                />
              </div>

              <div>
                <label htmlFor="input-prerequisites" className={labelCls}>
                  Pré-requis pour le bénévole{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="input-prerequisites"
                  type="text"
                  value={form.prerequisites}
                  onChange={(e) => setField('prerequisites', e.target.value)}
                  placeholder="Ex : À l'aise au programme de collège, disponibilité le samedi matin"
                  className={inputCls(false)}
                />
              </div>

              <div>
                <label htmlFor="input-zone-details" className={labelCls}>
                  Précisions sur le lieu / zone d’intervention{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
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

              <div>
                <label htmlFor="input-steps-to-join" className={labelCls}>
                  Étapes pour rejoindre la mission{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <textarea
                  id="input-steps-to-join"
                  rows={2}
                  value={form.steps_to_join}
                  onChange={(e) => setField('steps_to_join', e.target.value)}
                  placeholder="Ex : 1. Premier échange téléphonique 2. Présentation de l'élève 3. Démarrage des séances"
                  className={inputCls(false) + ' resize-none'}
                />
              </div>

              <div>
                <label htmlFor="input-practical-details" className={labelCls}>
                  Précisions pratiques (horaires, matériel…){' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="input-practical-details"
                  type="text"
                  value={form.practical_details}
                  onChange={(e) => setField('practical_details', e.target.value)}
                  placeholder="Ex : Mercredi de 15h à 16h30, manuels fournis sur place"
                  className={inputCls(false)}
                />
              </div>

              <div>
                <label htmlFor="input-benefits" className={labelCls}>
                  Apports pour le bénévole{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="input-benefits"
                  type="text"
                  value={form.benefits}
                  onChange={(e) => setField('benefits', e.target.value)}
                  placeholder="Ex : Attestation d'engagement, appui pédagogique, réseau de tuteurs"
                  className={inputCls(false)}
                />
              </div>
            </div>
          </section>
          </Reveal>

          {/* ── Groupe 4 : Calendrier, récapitulatif & charte ── */}
          <Reveal variant="scale">
          <section
            id="section-calendrier"
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5 scroll-mt-24"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#F26B4F] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#12355B]">
                  4. Calendrier & engagement éthique
                </h2>
                <p className="text-xs text-slate-600">
                  Les dates aident les bénévoles à s’organiser ; toutes sont facultatives.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="input-start-date" className={labelCls}>
                  Date de début souhaitée{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="input-start-date"
                  type="date"
                  value={form.start_date}
                  onChange={(e) => setField('start_date', e.target.value)}
                  className={inputCls(false)}
                />
              </div>

              <div>
                <label htmlFor="input-end-date" className={labelCls}>
                  Date de fin prévue{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="input-end-date"
                  type="date"
                  value={form.end_date}
                  onChange={(e) => setField('end_date', e.target.value)}
                  className={inputCls(false)}
                />
              </div>

              <div>
                <label htmlFor="input-deadline" className={labelCls}>
                  Date limite de candidature{' '}
                  <span className="font-normal text-slate-500">(facultatif)</span>
                </label>
                <input
                  id="input-deadline"
                  type="date"
                  value={form.deadline}
                  onChange={(e) => setField('deadline', e.target.value)}
                  className={inputCls(false)}
                />
              </div>

              {/* Récapitulatif en direct */}
              <div className="bg-[#F7FAFC] rounded-2xl border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
                <p className="font-bold text-[#12355B] uppercase tracking-wider text-[11px]">
                  Aperçu de votre mission
                </p>
                <p>
                  <strong className="text-[#12355B]">Publiant :</strong> {publisherDisplay}
                </p>
                <p>
                  <strong className="text-[#12355B]">Mission :</strong>{' '}
                  {form.title.trim() || 'Titre à renseigner'} ({form.school_level})
                </p>
                <p>
                  <strong className="text-[#12355B]">Lieu & format :</strong>{' '}
                  {form.city.trim() || 'Localité à préciser'} — {form.island} &bull;{' '}
                  {form.mentors_needed} bénévole{form.mentors_needed > 1 ? 's' : ''} ({form.expected_commitment})
                </p>
              </div>

              {/* Charte */}
              <div
                id="field-charter_accepted"
                className="p-4 rounded-2xl bg-[#0E7C86]/10 border border-[#0E7C86]/25 space-y-3"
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
                  <Link to="/transparence" className="text-[#0A6B74] font-bold underline">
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
          </Reveal>

          {/* Bouton d'envoi unique bien visible */}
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

        {/* Encart d'aide */}
        <Reveal variant="up">
        <aside className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-sm sm:text-base text-[#12355B]">
                Besoin d’aide pour rédiger votre appel ?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Notre équipe peut vous accompagner par message ou téléphone pour formuler la mission.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Nous contacter</span>
            </Link>
            <Link
              to="/missions"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              <span>Voir les missions</span>
            </Link>
          </div>
        </aside>
        </Reveal>
      </div>
    </div>
  );
};
