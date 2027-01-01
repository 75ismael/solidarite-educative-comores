import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { KeyMetric, Article, Testimonial, Partner, SiteSettings, HeroSlide } from '../../types';
import { Reveal, CountUpValue } from '../../components/Reveal';
import { PartnersMarquee } from '../../components/PartnersMarquee';
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  YoutubeIcon,
} from '../../components/SocialLinks';
import {
  BookOpen,
  HeartHandshake,
  ChevronLeft,
  ChevronRight,
  Award,
  Users,
  Heart,
  ArrowRight,
  Quote,
  Star,
  MapPin,
  PlusCircle,
} from 'lucide-react';

const formatStatValue = (raw: string): string => {
  return raw.trim();
};

const EFFECTIF_ILLUSTRATIONS = [
  '/images/hero-mentoring.jpg',
  '/images/collaborative-learning.jpg',
  '/images/online-tutoring.jpg',
  '/images/student-success.jpg',
  '/images/mentors-community.jpg',
];

const FALLBACK_METRICS: KeyMetric[] = [
  {
    id: -1,
    label: 'Territoires couverts',
    value: '4',
    icon: 'Users',
    description: 'Ngazidja, Ndzuwani, Mwali et diaspora',
  },
  {
    id: -2,
    label: 'Gratuit pour les familles',
    value: '100%',
    icon: 'Heart',
    description: 'Soutien scolaire entièrement bénévole et accessible',
  },
  {
    id: -3,
    label: 'Cycles accompagnés',
    value: '3',
    icon: 'BookOpen',
    description: 'Primaire, Collège et Lycée selon les besoins',
  },
  {
    id: -4,
    label: 'Suivi hebdomadaire',
    value: '1h-2h',
    icon: 'Award',
    description: 'Séances régulières avec carnet de liaison',
  },
];

const FALLBACK_TESTIMONIALS: Testimonial[] = [
  {
    id: -1,
    name: 'Fatima Ibrahim',
    role: "Parent d'élève au collège",
    quote:
      "Grâce au bénévole qui accompagne mon fils chaque semaine en français et méthodologie, il a repris confiance avant ses examens. Un immense soulagement pour notre famille.",
    location: 'Moroni, Grande Comore',
    photo_display: '/images/student-success.jpg',
    rating: 5,
  },
  {
    id: -2,
    name: 'Aminata Said',
    role: 'Mentore bénévole en mathématiques',
    quote:
      "Donner deux heures par semaine à distance depuis la France permet de créer un vrai déclic chez l'élève. Le suivi avec les parents rend chaque progrès concret.",
    location: 'Lyon • Coordination Diaspora',
    photo_display: '/images/online-tutoring.jpg',
    rating: 5,
  },
];

const DEFAULT_SITE_SETTINGS: SiteSettings = {
  hero_badge: 'Programme Pilote 2026 • Bureau & Coordination Comores – Diaspora',
  hero_title: 'Offrons un soutien scolaire bienveillant et gratuit.',
  hero_subtitle:
    'Nous mettons en relation des élèves du primaire, collège et lycée avec des bénévoles engagés (étudiants, enseignants, diaspora) pour un accompagnement méthodique, régulier et sécurisé.',
  hero_image: '/images/hero-mentoring.jpg',
  hero_tag_left: 'Accompagnement individualisé & bienveillant',
  hero_tag_right: '100% gratuit • Présentiel & Visio',
  about_badge: "C'est quoi JeMentore ?",
  about_title: 'Un accompagnement scolaire solidaire, structuré et gratuit pour chaque élève',
  about_content:
    "JeMentore (Solidarité Éducative Comores) est une initiative associative qui met en relation des élèves du primaire, du collège et du lycée aux Comores avec des mentors bénévoles qualifiés — étudiants, enseignants et membres de la diaspora.\n\nChaque élève bénéficie d'un binôme adapté à son niveau, ses matières prioritaires et ses disponibilités, en présentiel ou en visio légère pensée pour les connexions mobiles. Après chaque séance, un compte rendu simple dans le carnet de liaison permet aux parents et aux coordinateurs de suivre les progrès semaine après semaine.",
  about_image: '/images/collaborative-learning.jpg',
  about_badge_image: 'Ngazidja • Ndzuwani • Mwali • Diaspora',
  about_caption: 'Des binômes vérifiés et accompagnés pour donner à chaque élève les mêmes chances de réussite.',
  director_name: 'Direction JeMentore',
  director_role: 'Directeur de la plateforme • Solidarité Éducative Comores',
  director_photo: '/images/mentors-community.jpg',
  director_quote:
    "Aucun élève ne devrait être freiné dans sa réussite faute de moyens ou d'accompagnement.",
  director_message:
    "Nous avons créé JeMentore avec une conviction simple : la solidarité entre les générations, les enseignants sur place et la diaspora peut transformer durablement le parcours scolaire d'un enfant aux Comores.\n\nChaque heure donnée par un bénévole, chaque compte rendu partagé avec les parents et chaque don affecté aux outils d'étude bâtissent un cadre exigeant, bienveillant et transparent au service de la jeunesse comorienne.",
  cta_title: 'Vous souhaitez participer au projet ou inscrire un enfant ?',
  cta_subtitle:
    "Que vous ayez 1 heure par semaine à offrir ou que votre enfant ait besoin d'aide pour réussir ses examens, rejoignez notre communauté solidaire.",
  families_image: '/images/online-tutoring.jpg',
  community_image: '/images/mentors-community.jpg',
  success_image: '/images/student-success.jpg',
  donation_url: 'https://www.helloasso.com',
  facebook_url: '',
  instagram_url: '',
  tiktok_url: '',
  youtube_url: '',
};

export const HomePage: React.FC = () => {
  const [metrics, setMetrics] = useState<KeyMetric[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [activeTestimonialIdx, setActiveTestimonialIdx] = useState(0);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    apiClient
      .get('/cms/slides/')
      .then((res) => {
        const data = extractResults<HeroSlide>(res.data);
        if (data.length) {
          setHeroSlides(data);
          setActiveSlideIdx(0);
        }
      })
      .catch(() => {});

    apiClient
      .get('/cms/settings/')
      .then((res) => {
        if (res.data) {
          setSiteSettings((prev) => ({ ...prev, ...res.data }));
        }
      })
      .catch(() => {
        fetch('/site-images.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((cfg) => {
            if (!cfg) return;
            setSiteSettings((prev) => ({
              ...prev,
              hero_image: cfg.hero_home || prev.hero_image,
              about_image: cfg.benevoles_home || prev.about_image,
              director_name: cfg.directeur?.nom || prev.director_name,
              director_role: cfg.directeur?.fonction || prev.director_role,
              director_photo: cfg.directeur?.photo || cfg.communaute_about || prev.director_photo,
              director_message: cfg.directeur?.message || prev.director_message,
            }));
          })
          .catch(() => {});
      });

    apiClient
      .get('/cms/metrics/')
      .then((res) => {
        const data = extractResults<KeyMetric>(res.data);
        if (data.length) setMetrics(data);
      })
      .catch(() => {});

    apiClient
      .get('/cms/articles/')
      .then((res) => {
        const data = extractResults<Article>(res.data);
        if (data.length) setArticles(data.slice(0, 3));
      })
      .catch(() => {});

    apiClient
      .get('/cms/testimonials/')
      .then((res) => {
        const data = extractResults<Testimonial>(res.data);
        if (data.length) {
          setTestimonials(data);
          setActiveTestimonialIdx(0);
        }
      })
      .catch(() => {});

    apiClient
      .get('/cms/partners/')
      .then((res) => {
        const data = extractResults<Partner>(res.data);
        if (data.length) setPartners(data);
      })
      .catch(() => {});
  }, []);

  const metricStyles = [
    {
      accentBar: 'bg-[#0E7C86]',
      accentText: 'text-[#0E7C86]',
      Icon: Users,
    },
    {
      accentBar: 'bg-[#FFB627]',
      accentText: 'text-[#D99100]',
      Icon: Heart,
    },
    {
      accentBar: 'bg-[#F26B4F]',
      accentText: 'text-[#D95338]',
      Icon: BookOpen,
    },
    {
      accentBar: 'bg-[#12355B]',
      accentText: 'text-[#12355B]',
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

  const displayedMetrics = metrics.length > 0 ? metrics : FALLBACK_METRICS;
  const displayedSlides: HeroSlide[] =
    heroSlides.length > 0
      ? heroSlides
      : [
          {
            id: -1,
            badge: siteSettings.hero_badge,
            title: siteSettings.hero_title,
            subtitle: siteSettings.hero_subtitle,
            image_url: siteSettings.hero_image || '/images/hero-mentoring.jpg',
            tag_left: siteSettings.hero_tag_left,
            tag_right: siteSettings.hero_tag_right,
            order: 1,
            is_active: true,
          },
          {
            id: -2,
            badge: 'Solidarité Diaspora & Enseignants locaux',
            title: 'Partagez 1h à 2h par semaine avec un élève aux Comores.',
            subtitle:
              'Rejoignez notre équipe de mentors bénévoles pour accompagner des élèves motivés en mathématiques, français ou sciences, en présentiel ou à distance.',
            image_url: siteSettings.about_image || '/images/collaborative-learning.jpg',
            tag_left: 'Carnet de liaison numérique inclus',
            tag_right: 'Ngazidja • Ndzuwani • Mwali',
            order: 2,
            is_active: true,
          },
          {
            id: -3,
            badge: 'Sécurité, Méthode & Éthique',
            title: 'Un suivi pédagogique documenté et encadré pour chaque famille.',
            subtitle:
              "Dossiers anonymisés, charte éthique de protection des mineurs et accompagnement scolaire entièrement gratuit.",
            image_url: siteSettings.families_image || '/images/online-tutoring.jpg',
            tag_left: 'Dossiers élèves protégés',
            tag_right: 'Suivi hebdomadaire des progrès',
            order: 3,
            is_active: true,
          },
        ];

  const safeSlideIdx = activeSlideIdx % displayedSlides.length;
  const currentSlide = displayedSlides[safeSlideIdx];

  useEffect(() => {
    if (displayedSlides.length <= 1 || heroPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % displayedSlides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [displayedSlides.length, heroPaused]);

  const handlePrevSlide = () => {
    setActiveSlideIdx((prev) => (prev - 1 + displayedSlides.length) % displayedSlides.length);
  };

  const handleNextSlide = () => {
    setActiveSlideIdx((prev) => (prev + 1) % displayedSlides.length);
  };

  const heroSocialLinks = [
    {
      key: 'facebook',
      label: 'Facebook',
      url: siteSettings.facebook_url,
      Icon: FacebookIcon,
      hoverCls: 'hover:bg-[#1877F2] hover:border-[#1877F2] hover:text-white',
    },
    {
      key: 'instagram',
      label: 'Instagram',
      url: siteSettings.instagram_url,
      Icon: InstagramIcon,
      hoverCls: 'hover:bg-[#E1306C] hover:border-[#E1306C] hover:text-white',
    },
    {
      key: 'tiktok',
      label: 'TikTok',
      url: siteSettings.tiktok_url,
      Icon: TikTokIcon,
      hoverCls: 'hover:bg-white hover:border-white hover:text-[#12355B]',
    },
    {
      key: 'youtube',
      label: 'YouTube',
      url: siteSettings.youtube_url,
      Icon: YoutubeIcon,
      hoverCls: 'hover:bg-[#FF0000] hover:border-[#FF0000] hover:text-white',
    },
  ];

  const renderHeroSocialLink = (
    item: (typeof heroSocialLinks)[number],
    sizeCls: string
  ) => {
    const { key, label, url, Icon, hoverCls } = item;
    const trimmed = (url || '').trim();
    const cls = `${sizeCls} rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white flex items-center justify-center shadow-md transition-all duration-200 ${hoverCls}`;
    return trimmed ? (
      <a
        key={key}
        href={trimmed}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={label}
        title={label}
        className={cls}
      >
        <Icon className="w-4 h-4" />
      </a>
    ) : (
      <Link
        key={key}
        to="/contact"
        aria-label={`${label} (à configurer)`}
        title={`${label} — lien à configurer dans le CMS`}
        className={cls}
      >
        <Icon className="w-4 h-4" />
      </Link>
    );
  };

  const displayedTestimonials = testimonials.length > 0 ? testimonials : FALLBACK_TESTIMONIALS;
  const safeTestimonialIdx = activeTestimonialIdx % displayedTestimonials.length;
  const activeTestimonial = displayedTestimonials[safeTestimonialIdx];

  const handlePrevTestimonial = () => {
    setActiveTestimonialIdx((prev) => (prev - 1 + displayedTestimonials.length) % displayedTestimonials.length);
  };

  const handleNextTestimonial = () => {
    setActiveTestimonialIdx((prev) => (prev + 1) % displayedTestimonials.length);
  };

  const getHeroImagePosition = (imageUrl?: string, idx = 0): string => {
    const src = (imageUrl || '').toLowerCase();
    if (src.includes('online-tutoring')) return 'object-[65%_12%] sm:object-[center_12%]';
    if (src.includes('collaborative-learning')) return 'object-[center_20%]';
    if (src.includes('hero-mentoring')) return 'object-[center_10%]';
    return idx === 0 ? 'object-[center_15%]' : 'object-[center_20%]';
  };

  return (
    <div className="text-[#12355B] w-full max-w-full overflow-x-hidden [overflow-x:clip]">
      {/* ═══════════════════════════════════════════════════════════════════════
          1. HERO PLEINE LARGEUR : DIAPORAMA MULTI-PHOTOS + TEXTES DIFFÉRENTS
      ════════════════════════════════════════════════════════════════════════ */}
      <section
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="relative mt-16 sm:mt-[74px] w-full max-w-full overflow-hidden bg-[#12355B] min-h-[540px] sm:h-[580px] lg:h-[620px] pt-10 pb-20 sm:py-0 flex items-center [contain:layout_paint]"
      >
        {displayedSlides.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.image_url || '/images/hero-mentoring.jpg'}
            alt={slide.title}
            decoding="async"
            className={`absolute inset-0 w-full h-full object-cover ${getHeroImagePosition(
              slide.image_url,
              idx
            )} pointer-events-none select-none will-change-[opacity] transition-opacity duration-700 ease-out ${
              idx === safeSlideIdx ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}

        {/* Voile éditorial directionnel pour préserver le naturel de la photo */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0E2947]/85 via-[#0E2947]/65 to-[#0E2947]/75 lg:bg-gradient-to-r lg:from-[#0E2947]/92 lg:via-[#0E2947]/70 lg:to-[#0E2947]/20"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-4 sm:space-y-5 text-left">
            {/* Zone de texte du slide à hauteur stable pour éviter tout saut de page */}
            <div
              key={currentSlide.id}
              className="jm-slide-fade space-y-3 sm:space-y-4 min-h-[205px] sm:min-h-[215px] lg:min-h-[230px] flex flex-col justify-end"
            >
              {currentSlide.badge && (
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-[#FFB627]">
                  {currentSlide.badge}
                </p>
              )}

              <h1 className="font-display text-[1.65rem] sm:text-4xl lg:text-[2.85rem] font-extrabold tracking-[-0.02em] leading-[1.15] text-white line-clamp-3">
                {currentSlide.title === DEFAULT_SITE_SETTINGS.hero_title ? (
                  <>
                    Offrons un soutien scolaire{' '}
                    <span className="font-serif italic font-semibold text-[#5EEAD4]">bienveillant</span> et{' '}
                    <span className="text-[#FFB627]">gratuit</span>.
                  </>
                ) : (
                  currentSlide.title
                )}
              </h1>

              {currentSlide.subtitle && (
                <p className="text-slate-100/95 text-sm sm:text-base lg:text-[1.0625rem] leading-relaxed max-w-xl line-clamp-3">
                  {currentSlide.subtitle}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3.5 pt-1">
              <Link
                to="/devenir-benevole"
                className="group w-full sm:w-auto px-6 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-md transition-colors inline-flex items-center justify-center gap-2"
              >
                <HeartHandshake className="w-4 h-4" />
                <span>Devenir bénévole</span>
              </Link>
              <Link
                to="/demande-soutien"
                className="group w-full sm:w-auto px-6 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm shadow-md transition-colors inline-flex items-center justify-center gap-2"
              >
                <span>Inscrire un élève</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/faire-un-don"
                className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 text-sm font-semibold text-white hover:text-[#FFB627] underline underline-offset-4 transition-colors"
              >
                <Heart className="w-4 h-4 fill-[#F26B4F] text-[#F26B4F]" />
                <span>Faire un don</span>
              </Link>
            </div>

            <p className="text-xs sm:text-[13px] text-slate-200 font-medium min-h-[20px]">
              {[currentSlide.tag_left, currentSlide.tag_right].filter(Boolean).join('  ·  ')}
            </p>

            {/* Réseaux sociaux sur mobile (version compacte horizontale) */}
            <div className="flex md:hidden items-center gap-2.5 pt-1">
              <span className="text-[11px] font-semibold text-white/80 uppercase tracking-wider">
                Suivez-nous :
              </span>
              {heroSocialLinks.map((item) => renderHeroSocialLink(item, 'w-9 h-9'))}
            </div>
          </div>
        </div>

        {/* Barre verticale réseaux sociaux à droite de la photo (Facebook, Instagram, TikTok, YouTube) */}
        <aside
          aria-label="Nos réseaux sociaux"
          className="hidden md:flex flex-col items-center gap-2.5 absolute right-4 lg:right-8 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-[#12355B]/45 backdrop-blur-md border border-white/20 shadow-xl"
        >
          {heroSocialLinks.map((item) => renderHeroSocialLink(item, 'w-10 h-10 hover:scale-110'))}
        </aside>

        {/* Contrôles de défilement des photos Hero */}
        {displayedSlides.length > 1 && (
          <div className="absolute bottom-4 sm:bottom-5 inset-x-0 z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {displayedSlides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  aria-label={`Afficher la photo ${idx + 1} : ${slide.title}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeSlideIdx ? 'w-8 bg-[#FFB627]' : 'w-2.5 bg-white/45 hover:bg-white/80'
                  }`}
                />
              ))}
              <span className="text-xs font-semibold text-white/85 ml-1.5">
                {safeSlideIdx + 1} / {displayedSlides.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevSlide}
                aria-label="Photo précédente"
                className="p-2.5 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#12355B] border border-white/25 backdrop-blur-md transition-all cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextSlide}
                aria-label="Photo suivante"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#12355B] border border-white/25 backdrop-blur-md text-xs font-bold transition-all cursor-pointer"
              >
                <span className="hidden sm:inline">Suivante</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[2px] jm-logo-bar z-20" />
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          2. C'EST QUOI JEMENTORE ? (EXPLICATION DÉTAILLÉE + BOUTON EN SAVOIR PLUS)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="jm-apple-card-subtle rounded-none border-x-0 border-t-0 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <Reveal className="lg:col-span-7 space-y-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
                {siteSettings.about_badge}
              </p>

              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#12355B] leading-tight">
                {siteSettings.about_title}
              </h2>

              <div className="space-y-3.5 text-sm sm:text-base text-slate-700 leading-relaxed">
                {siteSettings.about_content
                  .split(/\n{2,}/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3">
                <div className="border-l-2 border-[#0E7C86] pl-3.5 py-0.5">
                  <div className="text-xs font-bold text-[#12355B]">Suivi pédagogique</div>
                  <div className="text-xs text-slate-600 mt-0.5">Objectifs &amp; carnet de liaison</div>
                </div>
                <div className="border-l-2 border-[#F26B4F] pl-3.5 py-0.5">
                  <div className="text-xs font-bold text-[#12355B]">Protection mineurs</div>
                  <div className="text-xs text-slate-600 mt-0.5">Dossiers anonymisés &amp; charte</div>
                </div>
                <div className="border-l-2 border-[#FFB627] pl-3.5 py-0.5">
                  <div className="text-xs font-bold text-[#12355B]">100 % Solidaire</div>
                  <div className="text-xs text-slate-600 mt-0.5">Accompagnement gratuit pour les familles</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/a-propos"
                  className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#12355B] hover:bg-[#0E7C86] text-white font-bold text-sm shadow-sm transition-colors"
                >
                  <span>En savoir plus</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <Link
                  to="/programmes"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A6B74] hover:text-[#12355B] underline underline-offset-4 transition-colors"
                >
                  <span>Découvrir nos programmes scolaires</span>
                </Link>
              </div>
            </Reveal>

            <Reveal delay={100} className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
                <div className="relative">
                  <img
                    src={siteSettings.about_image || '/images/collaborative-learning.jpg'}
                    alt="Accompagnement collaboratif JeMentore"
                    className="w-full h-72 sm:h-80 lg:h-[360px] object-cover object-center"
                  />
                </div>
                <div className="p-4 sm:p-5 bg-white space-y-1.5 border-t border-slate-100">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0A6B74]">
                    {siteSettings.about_badge_image}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {siteSettings.about_caption}
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          3. LES EFFECTIFS (LA MOBILISATION EN CHIFFRES)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Colonne éditoriale gauche */}
          <Reveal className="lg:col-span-5 space-y-4 lg:sticky lg:top-28">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
              Les effectifs &amp; repères
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#12355B] leading-tight">
              La mobilisation en chiffres
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Un réseau humain engagé au quotidien entre les Comores et la France pour accompagner chaque élève avec régularité et méthode.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-4">
              <Link
                to="/rapport-impact"
                className="group inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#12355B] hover:text-[#0E7C86] transition-colors"
              >
                <span className="underline underline-offset-4 decoration-[#0E7C86]/50 group-hover:decoration-[#0E7C86]">
                  Consulter le rapport d&apos;impact
                </span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Reveal>

          {/* Grille responsive des chiffres clés : 1 col (<360px) -> 2x2 sur mobile/tablette/desktop */}
          <div
            className="lg:col-span-7 min-w-0 grid grid-cols-1 min-[360px]:grid-cols-2 gap-3.5 sm:gap-5 items-stretch"
            style={{ colorScheme: 'light' }}
          >
            {displayedMetrics.map((m, idx) => {
              const style = metricStyles[idx % metricStyles.length];
              const Icon = getMetricIcon(m.icon, idx);
              const displayValue = formatStatValue(m.value);
              const indexLabel = String(idx + 1).padStart(2, '0');
              return (
                <Reveal key={m.id} delay={idx * 60} className="h-full">
                  <article className="h-full bg-white text-[#1D1D1F] rounded-[20px] border border-[rgba(0,0,0,0.08)] shadow-none hover:-translate-y-0.5 hover:border-[rgba(0,0,0,0.14)] hover:shadow-[0_6px_18px_rgba(15,23,42,0.05)] transition-all duration-200 p-4 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5">
                    <div className="space-y-3 sm:space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`w-5 h-0.5 rounded-full ${style.accentBar}`} aria-hidden="true" />
                          <span className="font-sans tabular-nums text-[11px] font-semibold text-slate-500">
                            {indexLabel}
                          </span>
                        </div>
                        <Icon className={`w-4 h-4 shrink-0 ${style.accentText}`} aria-hidden="true" />
                      </div>

                      <div className="space-y-1.5">
                        <div className="font-sans tabular-nums text-3xl sm:text-4xl lg:text-[2.65rem] font-bold text-[#12355B] tracking-[-0.03em] leading-none">
                          <CountUpValue value={displayValue} />
                        </div>
                        <h3 className="text-xs sm:text-sm md:text-base font-bold text-[#12355B] leading-snug pt-0.5">
                          {m.label}
                        </h3>
                      </div>
                    </div>

                    {m.description && (
                      <p className="text-[11px] sm:text-xs text-[#4B5563] leading-relaxed border-t border-[rgba(0,0,0,0.06)] pt-3 min-[360px]:min-h-[2.75rem] sm:min-h-[3.25rem]">
                        {m.description}
                      </p>
                    )}
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. MESSAGE DU DIRECTEUR (PLEINE LARGEUR)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="w-full bg-[#12355B] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <Reveal>
            <div className="space-y-8 text-center">
              <div className="flex flex-col items-center gap-4">
                <img
                  src={siteSettings.director_photo || '/images/mentors-community.jpg'}
                  alt={siteSettings.director_name}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover object-top border-2 border-[rgba(255,255,255,0.24)] shadow-[0_8px_24px_rgba(0,0,0,0.22)]"
                />
                <div className="space-y-1">
                  <p className="text-[11px] font-bold text-[#5EEAD4] uppercase tracking-[0.16em]">
                    Message du directeur
                  </p>
                  <div className="font-display font-bold text-xl sm:text-2xl text-white leading-tight">
                    {siteSettings.director_name}
                  </div>
                  <div className="text-xs sm:text-sm text-[#FFB627] font-medium">
                    {siteSettings.director_role}
                  </div>
                </div>
              </div>

              <div className="space-y-6 border-t border-white/10 pt-7 max-w-2xl mx-auto">
                <h2 className="font-sans text-xl sm:text-2xl lg:text-[2rem] font-semibold tracking-[-0.02em] leading-snug text-white">
                  {`«\u00A0${siteSettings.director_quote.trim().replace(/^«\s*|\s*»$/g, '')}\u00A0»`}
                </h2>

                <div className="space-y-3.5 max-w-2xl mx-auto text-center text-sm sm:text-base text-slate-200 leading-relaxed">
                  {siteSettings.director_message
                    .split(/\n{2,}/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                </div>

                <div className="pt-2">
                  <Link
                    to="/a-propos"
                    className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white text-white hover:text-[#12355B] border border-white/25 hover:border-white text-xs sm:text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12355B]"
                  >
                    <span>Notre histoire &amp; gouvernance</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          5. NOS DERNIÈRES ACTUALITÉS
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
                Vie associative &amp; terrain
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#12355B]">
                Nos dernières actualités
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-xl">
                Suivez les actions menées sur le terrain aux Comores, nos bilans et nos conseils pédagogiques.
              </p>
            </div>
            <Link
              to="/actualites"
              className="group inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-200 hover:border-[#0E7C86] text-xs sm:text-sm font-bold text-[#0A6B74] hover:text-[#12355B] transition-colors self-start sm:self-end"
            >
              <span>Toutes les actualités</span>
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>

        {articles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {articles.map((art, idx) => (
              <Reveal key={art.id} delay={idx * 80}>
                <article className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-[#0E7C86]/60 transition-all duration-200 flex flex-col justify-between group h-full">
                  <div>
                    <div className="h-48 w-full overflow-hidden bg-slate-100 relative">
                      <img
                        src={art.image_url || EFFECTIF_ILLUSTRATIONS[idx % EFFECTIF_ILLUSTRATIONS.length]}
                        alt={art.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-white/95 text-[#12355B] font-bold text-[11px] shadow-2xs">
                        {art.category_display || art.category}
                      </span>
                    </div>
                    <div className="p-6 space-y-2.5">
                      <div className="text-xs text-slate-500 font-medium">
                        {new Date(art.published_at).toLocaleDateString('fr-FR', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </div>

                      <h3 className="font-display font-bold text-[#12355B] text-base sm:text-lg group-hover:text-[#0E7C86] transition-colors leading-snug">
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
                      <span>Lire l&apos;article complet</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-[#FAF9F6] p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <h3 className="font-display font-bold text-[#12355B] text-base sm:text-lg">
                Retrouvez bientôt nos prochains articles et bilans
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                Toutes les publications associatives et ressources pédagogiques sont regroupées dans la rubrique Actualités.
              </p>
            </div>
            <Link
              to="/actualites"
              className="shrink-0 px-6 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-xs transition-colors"
            >
              Ouvrir les actualités
            </Link>
          </div>
        )}
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          6. AVIS & TÉMOIGNAGES
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="w-full bg-[#FAF9F6] border-y border-slate-200/80 text-[#12355B]">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A6B74] uppercase tracking-[0.14em]">
                  <Quote className="w-3.5 h-3.5 text-[#0E7C86]" />
                  Paroles de familles &amp; bénévoles
                </span>
                {activeTestimonial?.rating && (
                  <div className="inline-flex items-center gap-1" aria-label={`Note ${activeTestimonial.rating} sur 5`}>
                    {Array.from({ length: activeTestimonial.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#FFB627] text-[#FFB627]" />
                    ))}
                  </div>
                )}
              </div>

              <blockquote className="font-serif text-xl sm:text-2xl lg:text-[1.75rem] font-medium leading-relaxed text-[#12355B] min-h-[112px] sm:min-h-[96px]">
                « {activeTestimonial.quote} »
              </blockquote>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                {activeTestimonial.avatar_url || activeTestimonial.photo_display || activeTestimonial.photo ? (
                  <img
                    src={
                      activeTestimonial.avatar_url ||
                      activeTestimonial.photo_display ||
                      activeTestimonial.photo
                    }
                    alt={activeTestimonial.name}
                    className="w-14 h-14 rounded-full object-cover border-2 border-[#0E7C86] shadow-xs shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#12355B] text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                    {activeTestimonial.name.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div>
                  <div className="font-display font-bold text-base text-[#12355B]">
                    {activeTestimonial.name}
                  </div>
                  <div className="text-xs sm:text-sm text-[#0A6B74] font-semibold">
                    {activeTestimonial.role}
                  </div>
                </div>

                {activeTestimonial.location && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs text-slate-700 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#F26B4F]" />
                    {activeTestimonial.location}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrevTestimonial}
                  aria-label="Avis précédent"
                  className="p-3 rounded-full bg-white hover:bg-[#12355B] text-[#12355B] hover:text-white border border-slate-200 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextTestimonial}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#12355B] hover:bg-[#0E7C86] text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <span>Avis suivant</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                {displayedTestimonials.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTestimonialIdx(idx)}
                    aria-label={`Afficher l'avis ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeTestimonialIdx
                        ? 'w-7 bg-[#0E7C86]'
                        : 'w-2 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
                <span className="text-xs text-slate-600 ml-1 font-semibold">
                  {safeTestimonialIdx + 1} / {displayedTestimonials.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          7. NOS PARTENAIRES : LOGOS QUI DÉFILENT EN LARGEUR
      ════════════════════════════════════════════════════════════════════════ */}
      <PartnersMarquee partners={partners} />

      {/* ═══════════════════════════════════════════════════════════════════════
          8. APPEL À PARTICIPER (Avant le Footer)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <Reveal>
          <div className="rounded-2xl bg-[#12355B] text-white p-8 sm:p-14 text-center space-y-6">
            <h2 className="font-display text-2xl sm:text-4xl font-bold max-w-2xl mx-auto text-white">
              {siteSettings.cta_title}
            </h2>
            <p className="max-w-xl mx-auto text-slate-200 text-sm sm:text-base leading-relaxed">
              {siteSettings.cta_subtitle}
            </p>
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3 sm:gap-3.5 pt-2">
              <Link
                to="/devenir-benevole"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm transition-colors"
              >
                <HeartHandshake className="w-4 h-4" />
                <span>Rejoindre comme bénévole</span>
              </Link>
              <Link
                to="/demande-soutien"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm transition-colors"
              >
                <span>Trouver un mentor</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/publier-mission"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition-colors"
              >
                <PlusCircle className="w-4 h-4 text-[#FFB627]" />
                <span>Publier une mission</span>
              </Link>
              <Link
                to="/faire-un-don"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full border border-white/35 hover:border-white hover:bg-white/10 text-white font-semibold text-sm transition-colors"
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
