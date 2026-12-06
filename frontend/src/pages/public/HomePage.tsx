import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { KeyMetric, PublicMission, Article, Testimonial, FAQItem, Partner } from '../../types';
import { Reveal, CountUpValue } from '../../components/Reveal';
import {
  BookOpen,
  HeartHandshake,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  MapPin,
  Clock,
  Award,
  HelpCircle,
  Users,
  Heart,
  Building2,
  ExternalLink,
  FileText,
  GraduationCap,
  ArrowRight,
  Sparkles,
  PlusCircle,
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const [metrics, setMetrics] = useState<KeyMetric[]>([]);
  const [missions, setMissions] = useState<PublicMission[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [faq, setFaq] = useState<FAQItem[]>([]);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [activeJourney, setActiveJourney] = useState<'volunteer' | 'family'>('volunteer');

  useEffect(() => {
    // Charger le contenu CMS de la page d'accueil
    apiClient.get('/cms/metrics/').then((res) => {
      const data = extractResults<KeyMetric>(res.data);
      if (data.length) setMetrics(data);
    }).catch(() => {});

    apiClient.get('/volunteering/missions/').then((res) => {
      const data = extractResults<PublicMission>(res.data);
      setMissions(data.slice(0, 3));
    }).catch(() => {});

    apiClient.get('/cms/articles/').then((res) => {
      const data = extractResults<Article>(res.data);
      if (data.length) setArticles(data.slice(0, 3));
    }).catch(() => {});

    apiClient.get('/cms/testimonials/').then((res) => {
      const data = extractResults<Testimonial>(res.data);
      if (data.length) setTestimonials(data);
    }).catch(() => {});

    apiClient.get('/cms/faq/').then((res) => {
      const data = extractResults<FAQItem>(res.data);
      if (data.length) setFaq(data);
    }).catch(() => {});

    apiClient.get('/cms/partners/').then((res) => {
      const data = extractResults<Partner>(res.data);
      if (data.length) setPartners(data);
    }).catch(() => {});
  }, []);

  const metricStyles = [
    {
      border: 'border-t-4 border-t-[#0E7C86]',
      iconBg: 'bg-[#0E7C86]/10 text-[#0E7C86]',
      Icon: Users,
    },
    {
      border: 'border-t-4 border-t-[#FFB627]',
      iconBg: 'bg-[#FFB627]/20 text-[#12355B]',
      Icon: Heart,
    },
    {
      border: 'border-t-4 border-t-[#F26B4F]',
      iconBg: 'bg-[#F26B4F]/15 text-[#F26B4F]',
      Icon: BookOpen,
    },
    {
      border: 'border-t-4 border-t-[#12355B]',
      iconBg: 'bg-[#12355B]/10 text-[#12355B]',
      Icon: Award,
    },
  ];

  const getMetricIcon = (iconName: string, fallbackIdx: number) => {
    switch (iconName) {
      case 'Users':
        return Users;
      case 'Heart':
        return Heart;
      case 'BookOpen':
        return BookOpen;
      case 'Award':
        return Award;
      default:
        return metricStyles[fallbackIdx % metricStyles.length].Icon;
    }
  };

  const FourPetalsAccent: React.FC<{ align?: 'left' | 'center' }> = ({ align = 'center' }) => (
    <div
      aria-hidden="true"
      className={`inline-flex items-center gap-1.5 ${align === 'center' ? 'justify-center' : 'justify-start'}`}
    >
      <span className="w-5 h-1.5 rounded-full bg-[#12355B]" />
      <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
      <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
      <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
    </div>
  );

  return (
    <div className="space-y-16 text-[#12355B]">
      {/* ═══════════════════════════════════════════════════════════════════════
          BLOC 2 & 3 : ACCROCHE (2 COLONNES) + CHIFFRES CLÉS RAPPROCHÉS
      ════════════════════════════════════════════════════════════════════════ */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#F7FAFC] via-white to-[#FFF8EA] border-b border-slate-200/80">
        <div className="absolute inset-0 jm-dot-grid opacity-45 pointer-events-none" aria-hidden="true" />
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#0E7C86]/6 blur-3xl pointer-events-none" aria-hidden="true" />
        <div className="absolute bottom-0 right-10 w-80 h-80 rounded-full bg-[#FFB627]/10 blur-3xl pointer-events-none" aria-hidden="true" />

        {/* BLOC 2 : ACCROCHE ET PHOTO (Deux colonnes : texte à gauche, photo à droite) */}
        <section
          className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 relative z-10 ${
            metrics.length > 0 ? 'pb-10 sm:pb-12' : 'pb-14 sm:pb-16'
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Colonne gauche : texte & actions */}
            <div className="lg:col-span-6 space-y-5 text-left">
              <div className="jm-hero-enter inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white text-[#0A6B74] text-xs font-semibold tracking-wide border border-[#0E7C86]/25 shadow-2xs">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F26B4F] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F26B4F]"></span>
                </span>
                Programme Pilote 2026 • Coordination France &ndash; Comores
              </div>

              <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-[-0.02em] leading-[1.16] text-[#12355B]">
                Offrons un soutien scolaire{' '}
                <span className="text-[#0E7C86]">bienveillant</span> et{' '}
                <span className="text-[#F26B4F]">gratuit</span>.
              </h1>

              <div className="jm-hero-enter jm-delay-100">
                <FourPetalsAccent align="left" />
              </div>

              <p className="jm-hero-enter jm-delay-200 text-slate-700 text-sm sm:text-base leading-relaxed max-w-xl">
                Nous mettons en relation des élèves du primaire, collège et lycée avec des bénévoles engagés
                (étudiants, enseignants, diaspora) pour un accompagnement méthodique, régulier et sécurisé.
              </p>

              {/* Boutons : Bénévole en jaune, Élève en turquoise, Don en lien simple */}
              <div className="jm-hero-enter jm-delay-300 flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/devenir-benevole"
                  className="jm-btn-shine group px-6 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2"
                >
                  <HeartHandshake className="w-4 h-4 transition-transform group-hover:scale-110" />
                  <span>Devenir bénévole</span>
                </Link>
                <Link
                  to="/demande-soutien"
                  className="group px-6 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2"
                >
                  <span>Inscrire un élève</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/transparence#faire-un-don"
                  className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold text-[#12355B] hover:text-[#0E7C86] underline underline-offset-4 transition-colors"
                >
                  <Heart className="w-4 h-4 fill-[#F26B4F] text-[#F26B4F]" />
                  <span>Faire un don</span>
                </Link>
              </div>
            </div>

            {/* Colonne droite : photo avec UN seul logo pâle en arrière-plan */}
            <div className="lg:col-span-6 relative jm-hero-scale jm-delay-300">
              {/* Un seul logo pâle derrière la photo */}
              <img
                src="/logo-icon.png"
                alt=""
                aria-hidden="true"
                className="jm-watermark-drift pointer-events-none select-none absolute -top-8 -right-6 sm:-right-10 w-64 sm:w-80 h-auto opacity-[0.14]"
              />

              <div className="relative rounded-3xl overflow-hidden border border-slate-200/90 bg-white p-2 shadow-[0_24px_60px_-20px_rgba(18,53,91,0.22)] group">
                <div className="relative rounded-2xl overflow-hidden">
                  <img
                    src="/images/hero-mentoring.jpg"
                    alt="Séance de mentorat et accompagnement scolaire bénévole"
                    className="w-full h-64 sm:h-80 lg:h-[360px] object-cover object-center group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#12355B]/75 via-[#12355B]/10 to-transparent" />

                  {/* Badges flottants vitrine */}
                  <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
                    <div className="jm-float-slow bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/80 text-[#12355B] font-semibold flex items-center gap-2 shadow-md">
                      <span className="w-2 h-2 rounded-full bg-[#0E7C86] shrink-0"></span>
                      <span>Accompagnement individualisé &amp; bienveillant</span>
                    </div>
                    <div className="bg-[#FFB627] px-3 py-1.5 rounded-full text-[#12355B] font-bold flex items-center gap-1.5 shadow-md">
                      <Sparkles className="w-3.5 h-3.5 text-[#12355B] shrink-0" />
                      <span>100% gratuit &bull; Présentiel &amp; Visio</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BLOC 3 : CHIFFRES CLÉS (Affiché uniquement si des indicateurs réels sont publiés dans le CMS) */}
        {metrics.length > 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 sm:pb-12 relative z-10">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-5">
              {metrics.map((m, idx) => {
                const style = metricStyles[idx % metricStyles.length];
                const Icon = getMetricIcon(m.icon, idx);
                return (
                  <Reveal key={m.id} delay={idx * 80}>
                    <div
                      className={`bg-white/95 backdrop-blur-xs rounded-2xl p-4 sm:p-5 border border-slate-200 ${style.border} text-center space-y-1.5 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group h-full`}
                    >
                      <div className={`w-9 h-9 rounded-xl ${style.iconBg} flex items-center justify-center mx-auto group-hover:scale-110 transition-transform duration-300`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="font-display text-2xl sm:text-4xl font-bold text-[#12355B] tracking-tight group-hover:text-[#0E7C86] transition-colors">
                        <CountUpValue value={m.value} />
                      </div>
                      <div className="text-xs sm:text-sm font-semibold text-slate-600">
                        {m.label}
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </section>
        )}
        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOC 4 : COMMENT ÇA FONCTIONNE (Placé avant « Méthode & rigueur », sans grand cadre)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Comment ça fonctionne
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#12355B]">
              Des parcours simples, transparents et accompagnés
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Que vous souhaitiez transmettre votre savoir ou trouver un accompagnement de qualité pour un élève, découvrez chaque étape du parcours.
            </p>

            {/* Commutateur Bénévole (jaune) / Famille (turquoise) */}
            <div className="pt-3 flex justify-center">
              <div className="inline-flex flex-wrap justify-center gap-1.5 p-1.5 rounded-full bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveJourney('volunteer')}
                  className={`flex items-center gap-2 px-5 sm:px-7 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                    activeJourney === 'volunteer'
                      ? 'bg-[#FFB627] text-[#12355B] shadow-sm'
                      : 'text-[#12355B] hover:bg-white/70'
                  }`}
                >
                  <HeartHandshake className="w-4 h-4" />
                  Je souhaite devenir Bénévole
                </button>
                <button
                  type="button"
                  onClick={() => setActiveJourney('family')}
                  className={`flex items-center gap-2 px-5 sm:px-7 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
                    activeJourney === 'family'
                      ? 'bg-[#0E7C86] text-white shadow-sm'
                      : 'text-[#12355B] hover:bg-white/70'
                  }`}
                >
                  <GraduationCap className="w-4 h-4" />
                  Je cherche un soutien (Familles)
                </button>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Contenu selon l'onglet actif */}
        <div key={activeJourney} className="jm-tab-panel mt-10">
          {activeJourney === 'volunteer' ? (
            <div className="space-y-8">
              <div className="relative">
                {/* Ligne de progression connectée (desktop) */}
                <div
                  className="hidden lg:block absolute top-11 left-[12%] right-[12%] h-0.5 border-t-2 border-dashed border-[#FFB627]/70 pointer-events-none"
                  aria-hidden="true"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 relative">
                  {/* Étape 1 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#FFB627] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#FFB627]/25 text-[#12355B] font-bold text-xs tracking-wider">
                          ÉTAPE 01
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#FFB627] transition-all duration-300">
                          <FileText className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Candidature &amp; Matières
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Indiquez vos matières de prédilection, le niveau scolaire ciblé (primaire, collège, lycée) et votre disponibilité hebdomadaire (1 à 2h).
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Formulaire rapide en 2 minutes
                    </div>
                  </div>

                  {/* Étape 2 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#FFB627] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#FFB627]/25 text-[#12355B] font-bold text-xs tracking-wider">
                          ÉTAPE 02
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#FFB627] transition-all duration-300">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Charte éthique &amp; Entretien
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Signature numérique de notre Charte de protection des mineurs et court échange d'accueil avec l'équipe pour valider votre engagement.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Sécurité et cadre éthique garantis
                    </div>
                  </div>

                  {/* Étape 3 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#FFB627] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#FFB627]/25 text-[#12355B] font-bold text-xs tracking-wider">
                          ÉTAPE 03
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#FFB627] transition-all duration-300">
                          <HeartHandshake className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Matching affinitaire
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Notre équipe vous apparie avec un élève selon vos créneaux partagés, la matière clé et le format (présentiel ou visio).
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Binôme sur-mesure &amp; équilibré
                    </div>
                  </div>

                  {/* Étape 4 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#FFB627] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#FFB627]/25 text-[#12355B] font-bold text-xs tracking-wider">
                          ÉTAPE 04
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#FFB627] transition-all duration-300">
                          <BookOpen className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Tutorat &amp; Carnet de liaison
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Animation des séances hebdomadaires et remplissage du compte rendu succinct après chaque cours pour informer les parents et mesurer les progrès.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Tableau de bord &amp; ressources inclus
                    </div>
                  </div>
                </div>
              </div>

              {/* Immersion photo Bénévole */}
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#F7FAFC] shadow-xs group">
                <div className="grid grid-cols-1 md:grid-cols-12 items-center">
                  <div className="md:col-span-7 h-56 sm:h-64 md:h-72 overflow-hidden">
                    <img
                      src="/images/collaborative-learning.jpg"
                      alt="Mentorat collaboratif en action"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                  <div className="md:col-span-5 p-6 sm:p-8 lg:p-10 space-y-3">
                    <FourPetalsAccent align="left" />
                    <span className="block text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
                      Collectif &amp; Entraide
                    </span>
                    <h4 className="font-display text-lg sm:text-xl font-bold text-[#12355B] leading-snug">
                      Une mission humaine qui a du sens
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Chaque bénévole est formé, soutenu par la coordination et dispose d'outils simples pour faire progresser son binôme en toute confiance.
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions Bénévole */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-1">
                <Link
                  to="/devenir-benevole"
                  className="jm-btn-shine group w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>Rejoindre l'équipe des bénévoles</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/missions"
                  className="text-xs sm:text-sm text-[#0A6B74] hover:text-[#12355B] font-semibold underline underline-offset-4 flex items-center gap-1"
                >
                  Voir les missions en attente de bénévoles
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="relative">
                {/* Ligne de progression connectée (desktop) */}
                <div
                  className="hidden lg:block absolute top-11 left-[12%] right-[12%] h-0.5 border-t-2 border-dashed border-[#0E7C86]/40 pointer-events-none"
                  aria-hidden="true"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 relative">
                  {/* Étape 1 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#0E7C86] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-xs tracking-wider">
                          ÉTAPE 01
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#0E7C86] group-hover:text-white transition-all duration-300">
                          <FileText className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Demande d'aide scolaire
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Le parent remplit le formulaire : classe de l'enfant, matières nécessitant un soutien, objectifs et créneaux favorables.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Totalement gratuit et accessible
                    </div>
                  </div>

                  {/* Étape 2 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#0E7C86] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-xs tracking-wider">
                          ÉTAPE 02
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#0E7C86] group-hover:text-white transition-all duration-300">
                          <ShieldCheck className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Code secret &amp; Sécurité
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Un identifiant anonymisé (ex: COM-3401) est attribué à l'élève avec recueil du consentement parental.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Protection absolue des données
                    </div>
                  </div>

                  {/* Étape 3 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#0E7C86] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-xs tracking-wider">
                          ÉTAPE 03
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#0E7C86] group-hover:text-white transition-all duration-300">
                          <Users className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Attribution d'un tuteur
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        L'équipe mobilise un bénévole qualifié correspondant aux besoins exprimés et organise la mise en relation sécurisée.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Bénévoles sélectionnés et vérifiés
                    </div>
                  </div>

                  {/* Étape 4 */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 relative flex flex-col justify-between hover:border-[#0E7C86] hover:shadow-lg hover:-translate-y-1 transition-all duration-300 group">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-bold text-xs tracking-wider">
                          ÉTAPE 04
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:bg-[#0E7C86] group-hover:text-white transition-all duration-300">
                          <TrendingUp className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#12355B]">
                        Séances &amp; Suivi des progrès
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        L'élève suit ses séances régulières. Les parents consultent les notes dans le carnet de liaison et constatent la progression.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 text-[11px] text-[#0A6B74] font-semibold mt-4">
                      Visibilité totale pour les parents
                    </div>
                  </div>
                </div>
              </div>

              {/* Immersion photo Famille */}
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-[#F7FAFC] shadow-xs group">
                <div className="grid grid-cols-1 md:grid-cols-12 items-center">
                  <div className="md:col-span-7 h-56 sm:h-64 md:h-72 overflow-hidden">
                    <img
                      src="/images/online-tutoring.jpg"
                      alt="Tutorat scolaire à distance et en présentiel"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                  <div className="md:col-span-5 p-6 sm:p-8 lg:p-10 space-y-3">
                    <FourPetalsAccent align="left" />
                    <span className="block text-xs font-bold uppercase tracking-wider text-[#F26B4F]">
                      Proximité &amp; Sérénité
                    </span>
                    <h4 className="font-display text-lg sm:text-xl font-bold text-[#12355B] leading-snug">
                      Un tuteur dédié pour votre enfant
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Séances adaptées aux besoins de l'élève (maths, français, sciences). Les parents suivent chaque étape grâce au carnet de liaison numérique.
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions Famille */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-1">
                <Link
                  to="/demande-soutien"
                  className="jm-btn-shine group w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>Inscrire un élève gratuitement</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/transparence"
                  className="text-xs sm:text-sm text-[#0A6B74] hover:text-[#12355B] font-semibold underline underline-offset-4 flex items-center gap-1"
                >
                  Consulter notre charte et nos garanties
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOC 5 : MÉTHODE & RIGUEUR (Trois cartes de même style)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-xs font-bold uppercase tracking-wider text-[#0A6B74]">
              Méthode &amp; Rigueur
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#12355B]">
              Bien plus qu'une simple mise en relation
            </h2>
            <div>
              <FourPetalsAccent />
            </div>
            <p className="text-sm sm:text-base text-slate-600">
              Un dispositif pensé pour garantir la régularité pédagogique et la sécurité absolue des élèves.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Reveal delay={0}>
            <div className="group bg-white rounded-2xl border border-slate-200 border-t-4 border-t-[#0E7C86] p-7 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 space-y-4 h-full">
              <div className="w-12 h-12 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-300">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#12355B]">
                Suivi Pédagogique Documenté
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Chaque séance fait l'objet d'un compte rendu concis : notions abordées, exercices réalisés, niveau de compréhension et prochaines étapes.
              </p>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="group bg-white rounded-2xl border border-slate-200 border-t-4 border-t-[#0E7C86] p-7 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 space-y-4 h-full">
              <div className="w-12 h-12 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-300">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#12355B]">
                Protection Stricte des Mineurs
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Dossiers anonymisés, vérification des bénévoles, consentement parental formel et canal direct de signalement confidentiel.
              </p>
            </div>
          </Reveal>

          <Reveal delay={200}>
            <div className="group bg-white rounded-2xl border border-slate-200 border-t-4 border-t-[#0E7C86] p-7 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 space-y-4 h-full">
              <div className="w-12 h-12 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center group-hover:scale-110 group-hover:-rotate-3 transition-transform duration-300">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#12355B]">
                Transparence Totale
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Publication transparente des dons reçus, des dépenses affectées (connectivité, livrets scolaires) et des résultats agrégés d'impact.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOC 6 : MISSIONS EN ATTENTE (Bandeau compact quand il y a 0 mission)
      ════════════════════════════════════════════════════════════════════════ */}
      {missions.length > 0 ? (
        <section className="py-12 border-y border-slate-200 bg-[#F7FAFC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <Reveal>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
                    Appels publics au bénévolat
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B] mt-1">
                    Missions en attente de bénévoles
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/publier-mission"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs sm:text-sm font-semibold shadow-xs transition-all"
                  >
                    <PlusCircle className="w-4 h-4 text-[#FFB627]" />
                    <span>Publier une mission</span>
                  </Link>
                  <Link
                    to="/missions"
                    className="group inline-flex items-center gap-1 text-sm font-semibold text-[#0A6B74] hover:text-[#12355B] hover:underline"
                  >
                    <span>Voir toutes les missions ({missions.length})</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {missions.map((mission, idx) => (
                <Reveal key={mission.id} delay={idx * 100}>
                  <div className="rounded-2xl border border-slate-200 p-6 hover:border-[#0E7C86] transition-all duration-300 flex flex-col justify-between space-y-4 bg-white shadow-xs hover:shadow-lg hover:-translate-y-1 h-full">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#0E7C86]/10 text-[#0A6B74]">
                          {mission.subject_name}
                        </span>
                        <span className="text-xs text-slate-600 font-medium">
                          {mission.format_display}
                        </span>
                      </div>

                      <h3 className="font-display font-bold text-[#12355B] text-base line-clamp-2">
                        {mission.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                        {mission.description}
                      </p>

                      <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>{mission.island} {mission.city && `• ${mission.city}`}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#F26B4F]" />
                          <span>Engagement : {mission.expected_commitment}</span>
                        </div>
                      </div>
                    </div>

                    <Link
                      to="/devenir-benevole"
                      className="jm-btn-shine flex items-center justify-center gap-2 w-full py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-xs hover:shadow-md active:scale-[0.98] transition-all"
                    >
                      <span>Postuler à cette mission</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="rounded-2xl border border-slate-200 border-l-4 border-l-[#FFB627] bg-[#F7FAFC] px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs hover:shadow-sm transition-shadow">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
                    Appels publics au bénévolat
                  </span>
                  <span className="text-slate-300 hidden sm:inline">&bull;</span>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B]">
                    Missions en attente de bénévoles
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-600">
                  Toutes les missions actuelles ont trouvé un binôme. De nouveaux besoins peuvent être publiés gratuitement.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to="/publier-mission"
                  className="jm-btn-shine inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs sm:text-sm font-semibold shadow-xs transition-all"
                >
                  <PlusCircle className="w-4 h-4 text-[#FFB627]" />
                  <span>Publier une mission</span>
                </Link>
                <Link
                  to="/missions"
                  className="group inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 hover:border-[#0E7C86] text-xs sm:text-sm font-semibold text-[#0A6B74] hover:text-[#12355B] transition-all"
                >
                  <span>Voir toutes les missions (0)</span>
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* ACTUALITÉS & VIE ASSOCIATIVE (CMS) */}
      {articles.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-semibold">
                  <FileText className="w-3.5 h-3.5" /> Vie associative &amp; Conseils
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                  Dernières actualités &amp; Bilans
                </h2>
                <p className="text-sm text-slate-600 max-w-xl">
                  Suivez les étapes du projet solidaire aux Comores et découvrez nos conseils pédagogiques.
                </p>
              </div>
              <Link
                to="/actualites"
                className="group inline-flex items-center gap-1 text-sm font-semibold text-[#0A6B74] hover:text-[#12355B] hover:underline self-start sm:self-end"
              >
                <span>Toutes les actualités</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {articles.map((art, idx) => (
              <Reveal key={art.id} delay={idx * 100}>
                <article className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg hover:border-[#0E7C86] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group h-full">
                  <div>
                    {art.image_url && (
                      <div className="h-44 w-full overflow-hidden bg-slate-100">
                        <img
                          src={art.image_url}
                          alt={art.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                    )}
                    <div className="p-6 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] font-semibold text-[11px]">
                          {art.category_display || art.category}
                        </span>
                        <span>
                          {new Date(art.published_at).toLocaleDateString('fr-FR', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <h3 className="font-display font-bold text-[#12355B] text-base group-hover:text-[#0E7C86] transition-colors leading-snug">
                        {art.title}
                      </h3>

                      <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                        {art.excerpt || art.content.slice(0, 140) + '...'}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2">
                    <Link
                      to="/actualites"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0A6B74] group-hover:underline"
                    >
                      <span>Lire l'article complet</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* TÉMOIGNAGES (CMS) */}
      {testimonials.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="text-center max-w-xl mx-auto space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Ils témoignent de leur expérience
              </h2>
              <p className="text-sm text-slate-600">
                Familles accompagnées et bénévoles engagés racontent les progrès réalisés.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {testimonials.map((t, idx) => (
              <Reveal key={t.id} delay={idx * 90}>
                <div className="relative bg-[#F7FAFC] rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs space-y-4 hover:border-[#0E7C86] hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 h-full flex flex-col justify-between">
                  <span
                    className="font-display text-5xl leading-none text-[#0E7C86]/20 select-none block -mb-3"
                    aria-hidden="true"
                  >
                    &ldquo;
                  </span>
                  <p className="text-sm text-[#12355B] italic leading-relaxed">
                    « {t.quote} »
                  </p>
                  <div className="flex items-center justify-between text-xs border-t border-slate-200 pt-4">
                    <div>
                      <span className="font-bold text-[#12355B] block">{t.name}</span>
                      <span className="text-[#0A6B74] font-medium">{t.role}</span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#12355B] font-medium">
                      {t.location}
                    </span>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* PARTENAIRES & SOUTIENS (CMS) */}
      {partners.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-semibold">
                <Building2 className="w-3.5 h-3.5" /> Écosystème &amp; Partenariats
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Ils soutiennent l'accompagnement scolaire aux Comores
              </h2>
              <p className="text-sm text-slate-600">
                Institutions publiques, universités, associations de la diaspora et mécènes unis pour la réussite de chaque élève.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {partners.map((p, idx) => (
              <Reveal key={p.id} delay={idx * 80}>
                <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs hover:border-[#0E7C86] hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group h-full">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-[#12355B] tracking-wide">
                        {p.category_display || p.category}
                      </span>
                      {p.website_url && (
                        <a
                          href={p.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-500 hover:text-[#0E7C86] transition-colors"
                          title={`Visiter le site de ${p.name}`}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>

                    <div className="flex items-start gap-3.5">
                      {p.logo_url ? (
                        <img
                          src={p.logo_url}
                          alt={p.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0 shadow-2xs group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center font-bold shrink-0">
                          <Building2 className="w-6 h-6" />
                        </div>
                      )}
                      <div>
                        <h3 className="font-display font-bold text-[#12355B] text-sm group-hover:text-[#0E7C86] transition-colors leading-snug">
                          {p.name}
                        </h3>
                        {p.description && (
                          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                            {p.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {p.website_url && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-[#0A6B74] font-semibold">
                      <a
                        href={p.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline flex items-center gap-1"
                      >
                        <span>Découvrir leur action</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </Reveal>
            ))}
          </div>

          {/* Encart Devenir Partenaire */}
          <Reveal>
            <div className="bg-[#F7FAFC] rounded-3xl border border-slate-200 p-7 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center sm:text-left">
                <h4 className="font-display font-bold text-[#12355B] text-sm sm:text-base">
                  Vous représentez une institution, une école ou une entreprise ?
                </h4>
                <p className="text-xs sm:text-sm text-slate-600">
                  Rejoignez notre réseau de partenaires pour fournir du matériel pédagogique, des espaces d'étude ou de la connectivité.
                </p>
              </div>
              <Link
                to="/contact"
                className="shrink-0 px-6 py-2.5 rounded-full border-2 border-[#0E7C86] text-[#0A6B74] hover:bg-[#0E7C86] hover:text-white font-semibold text-xs transition-colors"
              >
                Proposer un partenariat
              </Link>
            </div>
          </Reveal>
        </section>
      )}

      {/* FAQ (CMS) */}
      {faq.length > 0 && (
        <section className="max-w-4xl mx-auto px-4 space-y-6">
          <Reveal>
            <div className="text-center space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Questions fréquentes
              </h2>
              <p className="text-sm text-slate-600">Comprendre le fonctionnement de l'accompagnement</p>
            </div>
          </Reveal>

          <div className="space-y-3">
            {faq.map((item, idx) => (
              <Reveal key={item.id} delay={idx * 60}>
                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:border-[#0E7C86]/60 transition-colors">
                  <button
                    onClick={() => setActiveFaq(activeFaq === item.id ? null : item.id)}
                    aria-expanded={activeFaq === item.id}
                    className="w-full text-left p-5 flex items-center justify-between gap-4 font-semibold text-[#12355B] text-sm hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <HelpCircle className="w-4 h-4 text-[#0E7C86] shrink-0" />
                      {item.question}
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-[#0E7C86] transition-transform duration-300 ${
                        activeFaq === item.id ? 'rotate-90' : ''
                      }`}
                    />
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                      activeFaq === item.id ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="p-5 pt-3 text-xs sm:text-sm text-slate-700 leading-relaxed border-t border-slate-100 bg-[#F7FAFC]">
                        {item.answer}
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          BLOC 7 : APPEL À PARTICIPER (Conservé : 1 logo pâle, Bénévole jaune, Aide turquoise, Don en contour)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="rounded-3xl bg-[#12355B] text-white p-8 sm:p-14 text-center space-y-6 shadow-[0_28px_65px_-20px_rgba(18,53,91,0.5)] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 jm-logo-bar" aria-hidden="true" />
            {/* Un seul logo blanc pâle en arrière-plan */}
            <img
              src="/logo-icon.png"
              alt=""
              aria-hidden="true"
              className="jm-watermark-drift pointer-events-none select-none absolute -left-12 -bottom-12 w-64 sm:w-80 h-auto brightness-0 invert opacity-[0.14]"
            />

            <h2 className="font-display text-2xl sm:text-4xl font-bold max-w-2xl mx-auto text-white relative z-10">
              Vous souhaitez participer au projet ou inscrire un enfant ?
            </h2>
            <p className="max-w-xl mx-auto text-slate-200 text-sm sm:text-base relative z-10 leading-relaxed">
              Que vous ayez 1 heure par semaine à offrir ou que votre enfant ait besoin d'aide pour réussir ses examens, rejoignez notre communauté solidaire.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 relative z-10 pt-2">
              <Link
                to="/devenir-benevole"
                className="jm-btn-shine group inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all"
              >
                <HeartHandshake className="w-4 h-4 transition-transform group-hover:scale-110" />
                <span>Rejoindre comme bénévole</span>
              </Link>
              <Link
                to="/demande-soutien"
                className="group inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all"
              >
                <span>Trouver un mentor</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/publier-mission"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-sm hover:-translate-y-0.5 active:scale-[0.98] transition-all"
              >
                <PlusCircle className="w-4 h-4 text-[#FFB627]" />
                <span>Publier une mission</span>
              </Link>
              <Link
                to="/transparence#faire-un-don"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full border-2 border-white/40 hover:border-white bg-transparent hover:bg-white/10 text-white font-semibold text-sm hover:-translate-y-0.5 active:scale-[0.98] transition-all"
              >
                <Heart className="w-4 h-4 fill-[#F26B4F] text-[#F26B4F]" />
                <span>Faire un don</span>
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};
