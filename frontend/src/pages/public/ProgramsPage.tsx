import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Reveal } from '../../components/Reveal';
import {
  BookOpen,
  GraduationCap,
  Award,
  Compass,
  Smartphone,
  Clock,
  CheckCircle2,
  ArrowRight,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const CYCLES = [
  {
    tag: 'Du CP au CM2',
    title: 'Programme Primaire',
    badge: null,
    desc: "Consolider la lecture fluide, l'expression écrite, la conjugaison et les bases du calcul (4 opérations) pour aborder le collège avec sérénité.",
    items: [
      'Français : lecture, grammaire et dictée',
      'Mathématiques : calcul et géométrie de base',
      'Méthodologie, organisation et autonomie',
    ],
    ctaLabel: 'Trouver un mentor (Primaire)',
    Icon: BookOpen,
    featured: false,
    accentTop: 'bg-[#0E7C86]',
    iconWrap: 'bg-[#0E7C86]/10 text-[#0E7C86]',
    tagCls: 'text-[#0A6B74]',
    btnCls: 'bg-[#F7FAFC] hover:bg-[#0E7C86] text-[#12355B] hover:text-white border border-slate-200 hover:border-[#0E7C86]',
    variant: 'left' as const,
    delay: 0,
  },
  {
    tag: 'De la 6ème à la 3ème',
    title: 'Programme Collège',
    badge: 'Préparation Brevet',
    desc: "Maîtrise de l'algèbre, de la géométrie démonstrative, des sciences et de la rédaction. Entraînement progressif sur les sujets d'examen.",
    items: [
      'Mathématiques : géométrie et calcul littéral',
      'Français : analyse de texte et rédaction',
      'Sciences de la Vie et de la Terre (SVT)',
      'Physique-Chimie',
    ],
    ctaLabel: 'Trouver un mentor (Collège)',
    Icon: Award,
    featured: true,
    accentTop: 'bg-[#FFB627]',
    iconWrap: 'bg-[#FFB627]/25 text-[#12355B]',
    tagCls: 'text-[#0A6B74]',
    btnCls: 'jm-btn-shine bg-[#0E7C86] hover:bg-[#0A6B74] text-white shadow-sm',
    variant: 'scale' as const,
    delay: 80,
  },
  {
    tag: 'De la 2nde à la Terminale',
    title: 'Programme Lycée',
    badge: null,
    desc: "Préparation méthodique au Baccalauréat. Approfondissement des notions clés, structuration des devoirs et appui à l'orientation.",
    items: [
      'Mathématiques & Analyse',
      'Physique-Chimie approfondie',
      'Philosophie & Littérature',
      'Histoire-Géographie',
    ],
    ctaLabel: 'Trouver un mentor (Lycée)',
    Icon: GraduationCap,
    featured: false,
    accentTop: 'bg-[#12355B]',
    iconWrap: 'bg-[#12355B]/10 text-[#12355B]',
    tagCls: 'text-[#12355B]',
    btnCls: 'bg-[#F7FAFC] hover:bg-[#12355B] text-[#12355B] hover:text-white border border-slate-200 hover:border-[#12355B]',
    variant: 'right' as const,
    delay: 160,
  },
];

const METHODOLOGY_PILLARS = [
  {
    title: 'Outils ultra-légers',
    desc: "Pas de logiciels lourds ni d'applications gourmandes en données : séances via appels, échanges d'exercices et supports légers.",
    Icon: Smartphone,
    iconWrap: 'bg-[#0E7C86]/10 text-[#0E7C86]',
  },
  {
    title: 'Régularité & ponctualité',
    desc: "Un rythme hebdomadaire fixe (1h à 2h par semaine). En cas d'imprévu réseau ou électrique, le créneau est adapté avec la famille.",
    Icon: Clock,
    iconWrap: 'bg-[#FFB627]/20 text-[#12355B]',
  },
  {
    title: 'Suivi documenté',
    desc: 'Compte rendu synthétique rempli par le mentor après chaque séance : notions travaillées, progrès observés et exercices conseillés.',
    Icon: CheckCircle2,
    iconWrap: 'bg-[#F26B4F]/15 text-[#D95338]',
  },
];

export const ProgramsPage: React.FC = () => {
  const [studentImage, setStudentImage] = useState('/images/student-success.jpg');

  useEffect(() => {
    apiClient
      .get('/cms/settings/')
      .then((res) => {
        if (res.data?.success_image) {
          setStudentImage(res.data.success_image);
        }
      })
      .catch(() => {
        fetch('/site-images.json')
          .then((res) => (res.ok ? res.json() : null))
          .then((cfg) => {
            if (cfg?.reussite_programmes) {
              setStudentImage(cfg.reussite_programmes);
            }
          })
          .catch(() => {});
      });
  }, []);

  return (
    <div className="bg-[#F7FAFC] pb-16">
      {/* 1. En-tête JeMentore avec filigrane à droite uniquement */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-30" aria-hidden="true" />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="hidden md:block absolute -right-14 top-1/2 -translate-y-1/2 w-72 h-72 opacity-[0.07] brightness-0 invert pointer-events-none select-none jm-watermark-drift"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-14 text-center space-y-5">
          <div className="jm-hero-enter inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627]">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Programmes scolaires &amp; méthodologie</span>
          </div>

          <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight max-w-4xl mx-auto">
            Un accompagnement adapté à chaque cycle scolaire
          </h1>

          <div className="jm-hero-enter jm-delay-100 inline-flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="w-5 h-1.5 rounded-full bg-white/50" />
            <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
            <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
            <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
          </div>

          <p className="jm-hero-enter jm-delay-200 text-slate-200 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            De la consolidation des fondamentaux en primaire jusqu’à la préparation du Brevet et du Baccalauréat, nos séances s’adaptent au niveau et au rythme de chaque élève.
          </p>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-14 relative z-10">
        {/* 2. Les 3 Cycles Scolaires */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7 items-stretch">
          {CYCLES.map((cycle) => {
            const Icon = cycle.Icon;
            return (
              <Reveal key={cycle.title} variant={cycle.variant} delay={cycle.delay}>
                <article
                  className={`h-full bg-white rounded-3xl overflow-hidden flex flex-col justify-between relative transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                    cycle.featured
                      ? 'border-2 border-[#0E7C86] shadow-md'
                      : 'border border-slate-200 shadow-sm'
                  }`}
                >
                  <div className={`h-1.5 w-full ${cycle.accentTop}`} />

                  <div className="p-6 sm:p-7 space-y-5 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${cycle.iconWrap}`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      {cycle.badge && (
                        <span className="px-3 py-1 rounded-full bg-[#0E7C86] text-white text-[11px] font-bold uppercase tracking-wider">
                          {cycle.badge}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className={`text-xs font-bold uppercase tracking-wider ${cycle.tagCls}`}>
                        {cycle.tag}
                      </span>
                      <h2 className="font-display text-xl font-bold text-[#12355B] mt-1">
                        {cycle.title}
                      </h2>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {cycle.desc}
                    </p>

                    <div className="space-y-2 pt-3 border-t border-slate-100 text-xs text-slate-700">
                      <div className="font-bold text-[#12355B]">Matières accompagnées :</div>
                      <ul className="space-y-1.5">
                        {cycle.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0E7C86] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 pb-6">
                    <Link
                      to="/demande-soutien"
                      className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full text-xs font-bold transition-all ${cycle.btnCls}`}
                    >
                      <span>{cycle.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </section>

        {/* 3. Mise en valeur pédagogique */}
        <Reveal variant="scale">
          <section className="bg-[#12355B] rounded-3xl overflow-hidden shadow-[0_24px_60px_-20px_rgba(18,53,91,0.45)] text-white">
            <div className="grid grid-cols-1 md:grid-cols-12 items-center">
              <div className="md:col-span-5 h-64 sm:h-80 overflow-hidden bg-[#0F2C4D]">
                <img
                  src={studentImage}
                  alt="Élève accompagné dans le cadre JeMentore"
                  className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="md:col-span-7 p-6 sm:p-10 space-y-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627] uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Approche pédagogique</span>
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                  Des séances régulières pour reprendre confiance pas à pas
                </h2>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  Un accompagnement bienveillant, adapté aux lacunes constatées avec la famille, libère la parole de l’élève, installe des habitudes de travail solides et prépare sereinement les évaluations en classe.
                </p>
                <div className="pt-1 flex flex-wrap gap-3">
                  <Link
                    to="/demande-soutien"
                    className="jm-btn-shine inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs sm:text-sm font-bold shadow-md transition-all"
                  >
                    <span>Trouver un mentor</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/devenir-benevole"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs sm:text-sm font-bold shadow-md transition-all"
                  >
                    <HeartHandshake className="w-4 h-4" />
                    <span>Devenir bénévole</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </Reveal>

        {/* 4. Méthodologie adaptée aux connexions légères */}
        <Reveal variant="up">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-10 space-y-7 shadow-sm">
            <div className="space-y-2 max-w-3xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A6B74] uppercase tracking-wider">
                <Compass className="w-3.5 h-3.5" />
                <span>Méthode &amp; pragmatisme</span>
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Une organisation adaptée aux réalités du terrain
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Pour tenir compte des aléas électriques ou de bande passante, nos binômes privilégient des outils sobres, accessibles sur téléphone et faciles à planifier.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {METHODOLOGY_PILLARS.map((pillar, idx) => {
                const Icon = pillar.Icon;
                return (
                  <Reveal key={pillar.title} variant="scale" delay={idx * 70}>
                    <div className="h-full p-5 rounded-2xl bg-[#F7FAFC] border border-slate-200 hover:border-[#0E7C86]/50 transition-colors space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pillar.iconWrap}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <h3 className="font-display font-bold text-sm text-[#12355B]">
                          {pillar.title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{pillar.desc}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </section>
        </Reveal>

        {/* 5. Rappel cadre éthique */}
        <Reveal variant="up">
          <aside className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display font-bold text-sm sm:text-base text-[#12355B]">
                  Un cadre sécurisé pour chaque séance
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Consentement parental obligatoire, carnets de suivi partagés et respect strict de la charte de protection des mineurs.
                </p>
              </div>
            </div>

            <Link
              to="/charte-ethique"
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-bold transition-colors shrink-0"
            >
              <span>Consulter la charte</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </aside>
        </Reveal>
      </div>
    </div>
  );
};
