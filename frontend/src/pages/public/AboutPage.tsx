import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { Partner, Milestone, BoardMember } from '../../types';
import { Reveal } from '../../components/Reveal';
import { PartnersMarquee } from '../../components/PartnersMarquee';
import {
  BookOpen,
  ShieldCheck,
  Heart,
  MapPin,
  Users,
  Target,
  CheckCircle2,
  History,
  HeartHandshake,
  ArrowRight,
  Compass,
  Wallet,
  Laptop,
  Mail,
} from 'lucide-react';

const GOVERNANCE_POLES = [
  {
    tag: 'Pédagogie',
    title: 'Coordination Pédagogique',
    desc: 'Évalue les demandes des familles, valide la priorité pédagogique, supervise les binômes et analyse les comptes rendus de séance.',
    icon: BookOpen,
    badgeCls: 'bg-[#0E7C86]/10 text-[#0A6B74]',
    borderHover: 'hover:border-[#0E7C86]/50',
  },
  {
    tag: 'Protection',
    title: 'Référent Protection Mineurs',
    desc: "Fonction étanche dédiée à la réception des signalements sensibles, à l'application de la charte et à la gestion des protocoles d'urgence.",
    icon: ShieldCheck,
    badgeCls: 'bg-[#F26B4F]/15 text-[#D95338]',
    borderHover: 'hover:border-[#F26B4F]/50',
  },
  {
    tag: 'Gestion',
    title: 'Responsable Financier',
    desc: 'Assure la conformité comptable, le contrôle des factures (connectivité, livrets scolaires) et la publication des comptes publics.',
    icon: Wallet,
    badgeCls: 'bg-[#FFB627]/25 text-[#12355B]',
    borderHover: 'hover:border-[#FFB627]/70',
  },
  {
    tag: 'Bénévoles',
    title: 'Responsable des Bénévoles',
    desc: 'Accompagne les nouveaux tuteurs, vérifie les compétences déclarées et organise la prise en main de la charte éthique.',
    icon: Users,
    badgeCls: 'bg-[#12355B]/10 text-[#12355B]',
    borderHover: 'hover:border-[#12355B]/40',
  },
  {
    tag: 'Terrain',
    title: 'Relais Locaux aux Comores',
    desc: 'Points de contact locaux à Ngazidja, Ndzuwani et Mwali pour le lien avec les établissements scolaires et le matériel pédagogique.',
    icon: MapPin,
    badgeCls: 'bg-[#0E7C86]/10 text-[#0A6B74]',
    borderHover: 'hover:border-[#0E7C86]/50',
  },
  {
    tag: 'Numérique',
    title: 'Support Technique & Données',
    desc: "Garantit l'anonymisation des dossiers élèves, la fluidité sur connexions légères et la sécurité des accès.",
    icon: Laptop,
    badgeCls: 'bg-[#12355B]/10 text-[#12355B]',
    borderHover: 'hover:border-[#12355B]/40',
  },
];

const TERRITORIAL_PHASES = [
  {
    phase: 'Phase 1 • Active',
    island: 'Grande Comore (Ngazidja)',
    zone: 'Zone pilote — Moroni et périphérie',
    active: true,
  },
  {
    phase: 'Phase 2',
    island: 'Anjouan (Ndzuwani)',
    zone: 'Ouverture progressive — Mutsamudu',
    active: false,
  },
  {
    phase: 'Phase 3',
    island: 'Mohéli (Mwali)',
    zone: 'Extension nationale — Fomboni',
    active: false,
  },
];

export const AboutPage: React.FC = () => {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [boardMembers, setBoardMembers] = useState<BoardMember[]>([]);
  const [galleryImages, setGalleryImages] = useState({
    community: '/images/mentors-community.jpg',
    success: '/images/student-success.jpg',
  });

  useEffect(() => {
    apiClient
      .get('/cms/board/')
      .then((res) => {
        const data = extractResults<BoardMember>(res.data);
        if (data.length) setBoardMembers(data);
      })
      .catch(() => {});
    apiClient
      .get('/cms/partners/')
      .then((res) => {
        const data = extractResults<Partner>(res.data);
        if (data.length) setPartners(data);
      })
      .catch(() => {});

    apiClient
      .get('/cms/milestones/')
      .then((res) => {
        const data = extractResults<Milestone>(res.data);
        if (data.length) setMilestones(data);
      })
      .catch(() => {});

    apiClient
      .get('/cms/settings/')
      .then((res) => {
        if (res.data) {
          setGalleryImages({
            community: res.data.community_image || '/images/mentors-community.jpg',
            success: res.data.success_image || '/images/student-success.jpg',
          });
        }
      })
      .catch(() => {
        fetch('/site-images.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((cfg) => {
            if (cfg) {
              setGalleryImages({
                community: cfg.communaute_about || '/images/mentors-community.jpg',
                success: cfg.reussite_programmes || '/images/student-success.jpg',
              });
            }
          })
          .catch(() => {});
      });
  }, []);

  return (
    <div className="bg-[#F7FAFC] pb-16">
      {/* 1. En-tête éditorial JeMentore */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-30" aria-hidden="true" />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="hidden md:block absolute -right-14 top-1/2 -translate-y-1/2 w-80 h-80 opacity-[0.07] brightness-0 invert pointer-events-none select-none jm-watermark-drift"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-14 sm:pt-28 sm:pb-16 text-center space-y-5">
          <div className="jm-hero-enter inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#FFB627]">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Projet associatif &bull; Solidarité éducative</span>
          </div>

          <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight max-w-4xl mx-auto">
            Donner à chaque élève les mêmes chances de réussir
          </h1>

          {/* Signature 4 couleurs du logo */}
          <div className="jm-hero-enter jm-delay-100 inline-flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="w-5 h-1.5 rounded-full bg-white/50" />
            <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
            <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
            <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
          </div>

          <p className="jm-hero-enter jm-delay-200 text-slate-200 text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            Née de la volonté commune de la diaspora en France et des acteurs éducatifs aux Comores, JeMentore organise un soutien scolaire bénévole, gratuit, structuré et sécurisé.
          </p>

          <div className="jm-hero-enter jm-delay-300 flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/devenir-benevole"
              className="jm-btn-shine inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs sm:text-sm shadow-md hover:-translate-y-0.5 transition-all"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Devenir bénévole</span>
            </Link>
            <Link
              to="/demande-soutien"
              className="jm-btn-shine inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-xs sm:text-sm shadow-md hover:-translate-y-0.5 transition-all"
            >
              <span>Trouver un mentor</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/charte-ethique"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-xs sm:text-sm transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-[#FFB627]" />
              <span>Charte éthique</span>
            </Link>
          </div>
        </div>

        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-16 relative z-10">
        {/* 2. Notre Mission & Notre Vision */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-stretch">
          <Reveal variant="left" delay={0}>
            <article className="h-full bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between">
              <div className="h-1.5 w-full bg-[#0E7C86]" />
              <div className="p-7 sm:p-8 space-y-4 flex-1">
                <div className="w-12 h-12 rounded-2xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center">
                  <Target className="w-6 h-6" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#12355B]">Notre Mission</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Identifier les élèves ayant besoin d’un appui scolaire aux Comores (primaire, collège, lycée), mobiliser des bénévoles qualifiés, constituer des binômes adaptés et assurer un suivi hebdomadaire factuel des progrès.
                </p>
              </div>
              <ul className="px-7 sm:px-8 pb-7 pt-4 border-t border-slate-100 space-y-2.5 text-xs sm:text-sm text-[#12355B] font-medium">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0" />
                  <span>Accès 100 % gratuit, sans barrière financière</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0" />
                  <span>Mise en relation ciblée selon les matières et créneaux</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0E7C86] shrink-0" />
                  <span>Carnet de liaison documenté après chaque séance</span>
                </li>
              </ul>
            </article>
          </Reveal>

          <Reveal variant="right" delay={90}>
            <article className="h-full bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between">
              <div className="h-1.5 w-full bg-[#FFB627]" />
              <div className="p-7 sm:p-8 space-y-4 flex-1">
                <div className="w-12 h-12 rounded-2xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center">
                  <Heart className="w-6 h-6" />
                </div>
                <h2 className="font-display text-2xl font-bold text-[#12355B]">Notre Vision</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Faire en sorte qu’aucun élève ne soit laissé de côté face aux examens (Brevet, Baccalauréat) ou aux fondamentaux de lecture et de calcul, en bâtissant un pont de solidarité durable entre la France et les Comores.
                </p>
              </div>
              <ul className="px-7 sm:px-8 pb-7 pt-4 border-t border-slate-100 space-y-2.5 text-xs sm:text-sm text-[#12355B] font-medium">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#FFB627] shrink-0" />
                  <span>Mobilisation des compétences de la diaspora et du terrain</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#FFB627] shrink-0" />
                  <span>Transparence complète dans la gestion des ressources</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#FFB627] shrink-0" />
                  <span>Protection inconditionnelle et anonymisation des mineurs</span>
                </li>
              </ul>
            </article>
          </Reveal>
        </section>

        {/* 3. Galerie terrain animée */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          <Reveal variant="left" delay={0}>
            <div className="rounded-3xl overflow-hidden shadow-md border border-slate-200 group relative bg-[#12355B]">
              <img
                src={galleryImages.community}
                alt="Communauté des mentors JeMentore"
                className="w-full h-72 sm:h-80 object-cover object-center group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F2C4D]/90 via-[#0F2C4D]/30 to-transparent flex items-end p-6 sm:p-7">
                <div className="text-white space-y-1.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#0E7C86] text-white text-[11px] font-bold uppercase tracking-wider">
                    Collectif engagé
                  </span>
                  <h3 className="font-display text-lg sm:text-xl font-bold">
                    Une communauté unie pour l’éducation
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Étudiants, enseignants et professionnels mobilisés chaque semaine.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal variant="right" delay={100}>
            <div className="rounded-3xl overflow-hidden shadow-md border border-slate-200 group relative bg-[#12355B]">
              <img
                src={galleryImages.success}
                alt="Réussite et confiance des élèves JeMentore"
                className="w-full h-72 sm:h-80 object-cover object-top group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F2C4D]/90 via-[#0F2C4D]/30 to-transparent flex items-end p-6 sm:p-7">
                <div className="text-white space-y-1.5">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFB627] text-[#12355B] text-[11px] font-bold uppercase tracking-wider">
                    Fierté &amp; Progression
                  </span>
                  <h3 className="font-display text-lg sm:text-xl font-bold">
                    Révéler le potentiel de chaque élève
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Un suivi régulier pour ancrer la méthodologie et la confiance en classe.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* 4. Notre Histoire & Genèse du Projet (CMS, affiché si des étapes existent) */}
        {milestones.length > 0 && (
          <section className="space-y-10">
            <Reveal>
              <div className="text-center max-w-2xl mx-auto space-y-2.5">
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold">
                  <History className="w-3.5 h-3.5" /> Les Origines du Projet
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                  Notre histoire : de l’initiative à l’action
                </h2>
                <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                  Comment enseignants sur place et bénévoles de la diaspora ont bâti un pont éducatif durable.
                </p>
              </div>
            </Reveal>

            <div className="relative border-l-2 border-[#0E7C86]/30 ml-4 sm:ml-28 space-y-6 pl-6 sm:pl-8 py-2">
              {milestones.map((m, idx) => (
                <Reveal key={m.id} delay={idx * 70}>
                  <div className="relative group">
                    <div className="absolute -left-[31px] sm:-left-[39px] top-2 w-6 h-6 rounded-full bg-white border-2 border-[#0E7C86] flex items-center justify-center text-[#0E7C86] shadow-xs group-hover:bg-[#0E7C86] group-hover:text-white transition-colors">
                      <span className="w-2 h-2 rounded-full bg-current" />
                    </div>

                    <div className="hidden sm:block absolute -left-28 top-1.5 w-20 text-right">
                      <span className="font-display text-lg font-extrabold text-[#12355B] tracking-tight">
                        {m.year}
                      </span>
                    </div>

                    <div className="bg-white rounded-3xl border border-slate-200 hover:border-[#0E7C86]/50 p-5 sm:p-6 shadow-xs hover:shadow-lg transition-all duration-300 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="sm:hidden font-display font-extrabold text-[#12355B] text-sm">
                          {m.year}
                        </span>
                        {m.tag && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0E7C86]/10 text-[#0A6B74]">
                            {m.tag}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-base sm:text-lg text-[#12355B]">
                        {m.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {m.description}
                      </p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        {/* 5. Organisation & Gouvernance */}
        <section className="space-y-8">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto space-y-2.5">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#12355B]/10 text-[#12355B] text-xs font-bold uppercase tracking-wider">
                <Users className="w-3.5 h-3.5 text-[#0E7C86]" /> Gouvernance
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Organisation &amp; séparation des rôles
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Une structure claire avec des responsabilités distinctes pour garantir qualité pédagogique, transparence et protection des mineurs.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {GOVERNANCE_POLES.map((pole, idx) => {
              const Icon = pole.icon;
              return (
                <Reveal key={pole.title} variant="scale" delay={idx * 55}>
                  <article
                    className={`h-full bg-white rounded-3xl border border-slate-200 ${pole.borderHover} p-6 shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300 space-y-3`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${pole.badgeCls}`}
                      >
                        {pole.tag}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-[#F7FAFC] border border-slate-200/80 text-[#12355B] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <h3 className="font-display font-bold text-base text-[#12355B]">
                      {pole.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {pole.desc}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>

          {boardMembers.length > 0 && (
            <div className="pt-6 space-y-6">
              <Reveal>
                <div className="text-center max-w-2xl mx-auto space-y-2">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold uppercase tracking-wider">
                    <Users className="w-3.5 h-3.5" /> Bureau de l'association
                  </span>
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#12355B]">
                    Les membres élus &amp; nommés du Bureau
                  </h3>
                </div>
              </Reveal>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                {boardMembers.map((member, idx) => {
                  const name = member.effective_name || member.display_name;
                  const title = member.effective_title || member.position_display;
                  const photo = member.effective_photo_url || member.photo_url;
                  return (
                    <Reveal key={member.id} variant="scale" delay={idx * 60}>
                      <article className="h-full bg-white rounded-3xl border border-slate-200 hover:border-[#0E7C86]/50 p-6 shadow-xs hover:shadow-lg transition-all duration-300 space-y-4 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="flex items-center gap-3.5">
                            {photo ? (
                              <img
                                src={photo}
                                alt={name}
                                className="w-14 h-14 rounded-full object-cover object-top border-2 border-[#0E7C86] shrink-0 shadow-xs"
                              />
                            ) : (
                              <div className="w-14 h-14 rounded-full bg-[#12355B] text-white flex items-center justify-center font-display font-bold text-base border-2 border-[#FFB627] shrink-0">
                                {name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFB627]/25 text-[#12355B] text-[11px] font-bold">
                                {title}
                              </span>
                              <h4 className="font-display font-bold text-base text-[#12355B] mt-1 truncate">
                                {name}
                              </h4>
                              {member.pole && (
                                <div className="text-xs text-[#0A6B74] font-semibold truncate">
                                  {member.pole}
                                </div>
                              )}
                            </div>
                          </div>

                          {member.bio && (
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {member.bio}
                            </p>
                          )}
                        </div>

                        {member.mandate_period && (
                          <div className="pt-3 border-t border-slate-100 text-[11px] font-semibold text-slate-500">
                            Mandat {member.mandate_period}
                          </div>
                        )}
                      </article>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 6. Périmètre d'action & déploiement aux Comores */}
        <Reveal variant="scale">
          <section className="relative overflow-hidden bg-[#12355B] text-white rounded-3xl p-7 sm:p-10 shadow-[0_24px_60px_-20px_rgba(18,53,91,0.45)] space-y-7">
            <div className="absolute inset-0 jm-dot-grid opacity-25 pointer-events-none" aria-hidden="true" />
            <img
              src="/logo-icon.png"
              alt=""
              aria-hidden="true"
              className="hidden sm:block pointer-events-none select-none absolute -right-10 -bottom-10 w-60 h-60 brightness-0 invert opacity-[0.09] jm-watermark-drift"
            />

            <div className="relative z-10 space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FFB627] uppercase tracking-wider">
                <Compass className="w-4 h-4" /> Périmètre d’action
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold">
                Déploiement progressif aux Comores
              </h2>
              <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
                Le dispositif démarre en phase pilote en Grande Comore (Ngazidja) puis s’étend progressivement à Anjouan (Ndzuwani) et Mohéli (Mwali) selon les évaluations de terrain.
              </p>
            </div>

            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
              {TERRITORIAL_PHASES.map((item) => (
                <div
                  key={item.island}
                  className={`rounded-2xl p-5 border transition-colors space-y-1.5 ${
                    item.active
                      ? 'bg-[#0E7C86]/35 border-[#FFB627]/60'
                      : 'bg-white/[0.08] border-white/15 hover:bg-white/[0.12]'
                  }`}
                >
                  <span
                    className={`text-xs font-bold block ${
                      item.active ? 'text-[#FFB627]' : 'text-teal-200'
                    }`}
                  >
                    {item.phase}
                  </span>
                  <div className="font-display font-bold text-base text-white">{item.island}</div>
                  <p className="text-xs text-slate-200">{item.zone}</p>
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      </div>

      {/* 7. Partenaires officiels — même affichage pleine largeur avec logos défilants que sur l'accueil */}
      <div className="mt-16 border-y border-slate-200/80">
        <PartnersMarquee
          partners={partners}
          title="Nos partenaires officiels"
          subtitle="Des organisations unies pour la réussite des élèves et l’égalité des chances."
        />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 relative z-10">
        {/* 8. Appel à rejoindre l'aventure */}
        <Reveal variant="scale">
          <section className="relative overflow-hidden rounded-3xl bg-white border border-slate-200 p-8 sm:p-12 text-center shadow-sm space-y-6">
            <div className="h-1 w-full jm-logo-bar absolute top-0 left-0 right-0" aria-hidden="true" />
            <div className="space-y-2 max-w-2xl mx-auto">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#12355B]">
                Participer au projet éducatif
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Rejoignez nos tuteurs bénévoles, inscrivez un élève ou échangez avec notre coordination sur un partenariat.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to="/devenir-benevole"
                className="jm-btn-shine inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs sm:text-sm shadow-md transition-all"
              >
                <HeartHandshake className="w-4 h-4" />
                <span>Rejoindre comme bénévole</span>
              </Link>
              <Link
                to="/demande-soutien"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-xs sm:text-sm shadow-md transition-all"
              >
                <span>Trouver un mentor</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full border border-slate-200 text-[#12355B] hover:bg-slate-50 font-bold text-xs sm:text-sm transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>Nous contacter</span>
              </Link>
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
};
