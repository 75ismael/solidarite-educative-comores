import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Reveal } from '../../components/Reveal';
import {
  Mail,
  Phone,
  MapPin,
  Send,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  Clock,
  User,
  Tag,
  Copy,
  Check,
  ArrowRight,
  Globe,
} from 'lucide-react';

const QUICK_SUBJECTS = [
  'Question sur un accompagnement',
  'Proposition de partenariat',
  'Question sur un don',
  'Autre demande',
];

export const ContactPage: React.FC = () => {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('contact@jementore.fr');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2200);
    } catch {
      // Ignorer si le presse-papiers est bloqué
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    try {
      await apiClient.post('/cms/contact/', form);
      setSuccess(true);
      setForm({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: '',
      });
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Une erreur est survenue lors de l'envoi de votre message. Veuillez réessayer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pb-12">
      {/* 1. En-tête éditorial */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F7FAFC] via-white to-[#FFF8EA] border-b border-slate-200/80">
        <div className="absolute inset-0 jm-dot-grid opacity-45 pointer-events-none" aria-hidden="true" />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="jm-watermark-drift pointer-events-none select-none absolute -right-10 -top-10 w-64 sm:w-80 h-auto opacity-[0.11]"
        />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative z-10 text-center space-y-4">
          <div className="jm-hero-enter inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white text-[#0A6B74] text-xs font-semibold border border-[#0E7C86]/25 shadow-2xs">
            <MessageSquare className="w-3.5 h-3.5 text-[#0E7C86]" />
            <span>Écoute &amp; Partenariats</span>
          </div>

          <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-5xl font-bold text-[#12355B] tracking-[-0.02em]">
            Contactez l'équipe du projet
          </h1>

          {/* Signature 4 pétales du logo */}
          <div className="jm-hero-enter jm-delay-100 inline-flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="w-5 h-1.5 rounded-full bg-[#12355B]" />
            <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
            <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
            <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
          </div>

          <p className="jm-hero-enter jm-delay-200 text-slate-700 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            Une question sur un accompagnement, une proposition de partenariat ou un besoin d'information ? Notre équipe vous répond sous 48h.
          </p>

          {/* Repères rapides */}
          <div className="jm-hero-enter jm-delay-300 flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-[#12355B] font-semibold shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-[#0E7C86]" />
              Réponse sous 48h
            </span>
            <a
              href="mailto:contact@jementore.fr"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#0E7C86] text-[#12355B] font-semibold shadow-2xs transition-colors"
            >
              <Mail className="w-3.5 h-3.5 text-[#F26B4F]" />
              contact@jementore.fr
            </a>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-[#12355B] font-semibold shadow-2xs">
              <Globe className="w-3.5 h-3.5 text-[#FFB627]" />
              Coordination France &ndash; Comores
            </span>
          </div>
        </div>
        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* 2. Contenu principal : Formulaire + Relais territoriaux */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Formulaire de Contact (7 cols) */}
          <Reveal className="lg:col-span-7">
            <div className="bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-[0_24px_60px_-22px_rgba(18,53,91,0.16)]">
              <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
              <div className="p-6 sm:p-8 lg:p-9 space-y-6">
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#12355B]">
                    Envoyez-nous un message
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Remplissez ce formulaire pour joindre la coordination pédagogique ou administrative.
                  </p>
                </div>

                {success ? (
                  <div className="jm-tab-panel p-8 rounded-2xl bg-[#F7FAFC] border border-[#0E7C86]/30 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-[#0E7C86]/15 text-[#0E7C86] flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <h3 className="font-display font-bold text-[#12355B] text-xl">
                      Message envoyé avec succès !
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                      Merci de votre message. Notre équipe va l'étudier avec attention et vous recontacter très prochainement.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSuccess(false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Envoyer un autre message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    {errorMsg && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-[#FFF4F1] border border-[#F26B4F] text-[#12355B] text-xs sm:text-sm flex items-center gap-2.5 font-medium"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 text-[#F26B4F]" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    {/* Raccourcis d'objet */}
                    <div className="space-y-2">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Sujets fréquents
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {QUICK_SUBJECTS.map((subj) => {
                          const active = form.subject === subj;
                          return (
                            <button
                              key={subj}
                              type="button"
                              onClick={() => setForm({ ...form, subject: subj })}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#0E7C86] border-[#0E7C86] text-white shadow-2xs'
                                  : 'bg-[#F7FAFC] border-slate-200 text-[#12355B] hover:border-[#0E7C86]'
                              }`}
                            >
                              {subj}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="contact-name" className="block text-xs font-semibold text-[#12355B] mb-1.5">
                          Votre nom complet *
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="contact-name"
                            type="text"
                            required
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="Ex: Mohamed Ali"
                            className="w-full text-sm pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="contact-email" className="block text-xs font-semibold text-[#12355B] mb-1.5">
                          Votre adresse e-mail *
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="contact-email"
                            type="email"
                            required
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="nom@exemple.com"
                            className="w-full text-sm pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none transition-colors"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#12355B] mb-1.5">
                          Téléphone / WhatsApp
                        </label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="contact-phone"
                            type="text"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="+269 ... ou +33 ..."
                            className="w-full text-sm pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none transition-colors"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="contact-subject" className="block text-xs font-semibold text-[#12355B] mb-1.5">
                          Objet de votre demande *
                        </label>
                        <div className="relative">
                          <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="contact-subject"
                            type="text"
                            required
                            value={form.subject}
                            onChange={(e) => setForm({ ...form, subject: e.target.value })}
                            placeholder="Ex: Partenariat école, question don..."
                            className="w-full text-sm pl-10 pr-3.5 py-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none transition-colors"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="contact-message" className="block text-xs font-semibold text-[#12355B] mb-1.5">
                        Votre message *
                      </label>
                      <textarea
                        id="contact-message"
                        required
                        rows={5}
                        value={form.message}
                        onChange={(e) => setForm({ ...form, message: e.target.value })}
                        placeholder="Précisez votre demande ou vos interrogations..."
                        className="w-full text-sm p-3.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none transition-colors resize-none"
                      ></textarea>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="jm-btn-shine group w-full py-3.5 px-6 rounded-full bg-[#FFB627] hover:bg-[#F0A412] disabled:opacity-50 text-[#12355B] font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      <span>{submitting ? 'Envoi en cours...' : 'Transmettre mon message'}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </Reveal>

          {/* Coordonnées & Relais Locaux (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <Reveal delay={100}>
              <div className="bg-[#12355B] text-white rounded-3xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(18,53,91,0.45)] relative">
                <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
                <img
                  src="/logo-icon.png"
                  alt=""
                  aria-hidden="true"
                  className="jm-watermark-drift pointer-events-none select-none absolute -right-12 -bottom-12 w-64 h-auto brightness-0 invert opacity-[0.14]"
                />

                <div className="p-6 sm:p-8 space-y-5 relative z-10">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FFB627]">
                      <MapPin className="w-3.5 h-3.5" />
                      Présence terrain &amp; coordination
                    </span>
                    <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                      Nos Relais Territoriaux
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      Pour rencontrer nos coordinateurs locaux, remettre des manuels ou convenir de partenariats scolaires.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2">
                    {/* Relais 1 */}
                    <div className="rounded-2xl bg-white/[0.08] border border-white/[0.12] p-4 space-y-1.5 hover:bg-white/[0.12] transition-colors">
                      <span className="font-display font-bold text-[#FFB627] text-xs sm:text-sm block">
                        Grande Comore (Ngazidja) — Pilote
                      </span>
                      <p className="text-xs text-slate-100 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                        <span>Moroni, Quartier Coulée / Mtsangani</span>
                      </p>
                      <a
                        href="tel:+2693321122"
                        className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-[#FFB627] transition-colors font-medium"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#FFB627] shrink-0" />
                        <span>Tél : +269 332 11 22</span>
                      </a>
                    </div>

                    {/* Relais 2 */}
                    <div className="rounded-2xl bg-white/[0.08] border border-white/[0.12] p-4 space-y-1.5 hover:bg-white/[0.12] transition-colors">
                      <span className="font-display font-bold text-[#FFB627] text-xs sm:text-sm block">
                        Anjouan (Ndzuwani)
                      </span>
                      <p className="text-xs text-slate-100 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                        <span>Mutsamudu Centre</span>
                      </p>
                      <a
                        href="mailto:relais-anjouan@jementore.fr"
                        className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-[#FFB627] transition-colors font-medium"
                      >
                        <Mail className="w-3.5 h-3.5 text-[#FFB627] shrink-0" />
                        <span>Contact : relais-anjouan@jementore.fr</span>
                      </a>
                    </div>

                    {/* Relais 3 */}
                    <div className="rounded-2xl bg-white/[0.08] border border-white/[0.12] p-4 space-y-2 hover:bg-white/[0.12] transition-colors">
                      <span className="font-display font-bold text-[#FFB627] text-xs sm:text-sm block">
                        Coordination France (Diaspora)
                      </span>
                      <p className="text-xs text-slate-100 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#0E7C86] shrink-0" />
                        <span>Paris / Marseille (Siège administratif)</span>
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href="mailto:contact@jementore.fr"
                          className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-[#FFB627] transition-colors font-medium"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#FFB627] shrink-0" />
                          <span>Email : contact@jementore.fr</span>
                        </a>
                        <button
                          type="button"
                          onClick={handleCopyEmail}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          {copiedEmail ? (
                            <>
                              <Check className="w-3 h-3 text-[#FFB627]" />
                              <span>Copié</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copier</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Note de confidentialité */}
            <Reveal delay={180}>
              <div className="bg-[#FFF4F1] rounded-2xl border border-[#F26B4F]/40 p-5 sm:p-6 space-y-3 shadow-2xs">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#12355B]">
                  <ShieldCheck className="w-4 h-4 text-[#F26B4F] shrink-0" />
                  <span>Note de confidentialité</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Les dossiers des élèves ne doivent jamais être envoyés par ce formulaire public. Pour inscrire un enfant, veuillez utiliser le{' '}
                  <Link
                    to="/demande-soutien"
                    className="text-[#0A6B74] font-semibold underline underline-offset-2 hover:text-[#12355B]"
                  >
                    formulaire sécurisé de demande d'accompagnement
                  </Link>
                  .
                </p>
                <Link
                  to="/demande-soutien"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A6B74] hover:text-[#12355B] transition-colors"
                >
                  <span>Accéder au formulaire sécurisé</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </div>
  );
};
