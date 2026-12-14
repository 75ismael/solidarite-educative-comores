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
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Award,
  Users,
  Heart,
  FileText,
  ArrowRight,
  Sparkles,
  Quote,
  Star,
  MapPin,
  PlusCircle,
} from 'lucide-react';

const formatStatWithPlus = (raw: string): string => {
  const trimmed = raw.trim();
  if (!trimmed) return trimmed;
  if (trimmed.startsWith('+')) return trimmed;
  if (/^\d[\d\s]*\+$/.test(trimmed)) return `+${trimmed.slice(0, -1).trim()}`;
  if (/^\d[\d\s]*$/.test(trimmed)) return `+${trimmed}`;
  return trimmed;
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
    description: 'Ngazidja, Ndzuwani, Mwali et coordination France',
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
  hero_badge: 'Programme Pilote 2026 • Coordination France – Comores',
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
      accent: 'bg-[#0E7C86]',
      iconBg: 'bg-[#0E7C86]/10 text-[#0E7C86]',
      Icon: Users,
    },
    {
      accent: 'bg-[#FFB627]',
      iconBg: 'bg-[#FFB627]/20 text-[#12355B]',
      Icon: Heart,
    },
    {
      accent: 'bg-[#F26B4F]',
      iconBg: 'bg-[#F26B4F]/15 text-[#F26B4F]',
      Icon: BookOpen,
    },
    {
      accent: 'bg-[#12355B]',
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

  const FourPetalsAccent: React.FC<{ align?: 'left' | 'center'; light?: boolean }> = ({
    align = 'center',
    light = false,
  }) => (
    <div
      aria-hidden="true"
      className={`inline-flex items-center gap-1.5 ${align === 'center' ? 'justify-center' : 'justify-start'}`}
    >
      <span className={`w-5 h-1.5 rounded-full ${light ? 'bg-white/90' : 'bg-[#12355B]'}`} />
      <span className="w-5 h-1.5 rounded-full bg-[#0E7C86]" />
      <span className="w-5 h-1.5 rounded-full bg-[#FFB627]" />
      <span className="w-5 h-1.5 rounded-full bg-[#F26B4F]" />
    </div>
  );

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
            badge: 'Sécurité, Méthode & Transparence',
            title: 'Un suivi pédagogique documenté et encadré pour chaque famille.',
            subtitle:
              "Dossiers anonymisés, charte éthique de protection des mineurs et transparence financière totale sur l'ensemble des dons.",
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

  return (
    <div className="text-[#12355B]">
      {/* ═══════════════════════════════════════════════════════════════════════
          1. HERO PLEINE LARGEUR : DIAPORAMA MULTI-PHOTOS + TEXTES DIFFÉRENTS
      ════════════════════════════════════════════════════════════════════════ */}
      <section
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="relative overflow-hidden bg-[#12355B] min-h-[560px] sm:min-h-[620px] lg:min-h-[680px] flex items-center"
      >
        {displayedSlides.map((slide, idx) => (
          <img
            key={slide.id}
            src={slide.image_url || '/images/hero-mentoring.jpg'}
            alt={slide.title}
            className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out ${
              idx === safeSlideIdx ? 'opacity-100 scale-[1.01]' : 'opacity-0 scale-100 pointer-events-none'
            }`}
          />
        ))}

        {/* Voile dégradé adaptable aux couleurs JeMentore */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#12355B]/90 via-[#12355B]/80 to-[#0E7C86]/75 lg:bg-gradient-to-r lg:from-[#12355B]/95 lg:via-[#12355B]/80 lg:to-[#0E7C86]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#12355B]/85 via-transparent to-[#12355B]/30"
        />

        <div
          aria-hidden="true"
          className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#0E7C86]/25 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 right-10 w-80 h-80 rounded-full bg-[#FFB627]/15 blur-3xl pointer-events-none"
        />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="jm-watermark-drift pointer-events-none select-none hidden md:block absolute -bottom-12 right-6 lg:right-14 w-64 lg:w-80 h-auto opacity-[0.12]"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 sm:pt-28 sm:pb-20 lg:pt-32 lg:pb-24">
          <div key={currentSlide.id} className="max-w-2xl space-y-5 text-left">
            {currentSlide.badge && (
              <div className="jm-hero-enter inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-white text-xs font-semibold tracking-wide border border-white/25 shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FFB627] opacity-85"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FFB627]"></span>
                </span>
                {currentSlide.badge}
              </div>
            )}

            <h1 className="jm-hero-enter jm-delay-100 font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold tracking-[-0.02em] leading-[1.15] text-white drop-shadow-sm">
              {currentSlide.title === DEFAULT_SITE_SETTINGS.hero_title ? (
                <>
                  Offrons un soutien scolaire{' '}
                  <span className="text-[#5EEAD4]">bienveillant</span> et{' '}
                  <span className="text-[#FFB627]">gratuit</span>.
                </>
              ) : (
                currentSlide.title
              )}
            </h1>

            <div className="jm-hero-enter jm-delay-100">
              <FourPetalsAccent align="left" light />
            </div>

            {currentSlide.subtitle && (
              <p className="jm-hero-enter jm-delay-200 text-slate-100/95 text-sm sm:text-base lg:text-[1.0625rem] leading-relaxed max-w-xl">
                {currentSlide.subtitle}
              </p>
            )}

            <div className="jm-hero-enter jm-delay-300 flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/devenir-benevole"
                className="jm-btn-shine group px-6 py-3.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2"
              >
                <HeartHandshake className="w-4 h-4 transition-transform group-hover:scale-110" />
                <span>Devenir bénévole</span>
              </Link>
              <Link
                to="/demande-soutien"
                className="group px-6 py-3.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm border border-white/20 shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2"
              >
                <span>Inscrire un élève</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                to="/transparence#faire-un-don"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-white hover:text-[#FFB627] underline underline-offset-4 transition-colors"
              >
                <Heart className="w-4 h-4 fill-[#F26B4F] text-[#F26B4F]" />
                <span>Faire un don</span>
              </Link>
            </div>

            {(currentSlide.tag_left || currentSlide.tag_right) && (
              <div className="jm-hero-enter jm-delay-400 flex flex-wrap items-center gap-2.5 pt-3 text-[11px] sm:text-xs">
                {currentSlide.tag_left && (
                  <div className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/80 text-[#12355B] font-semibold flex items-center gap-2 shadow-md">
                    <span className="w-2 h-2 rounded-full bg-[#0E7C86] shrink-0"></span>
                    <span>{currentSlide.tag_left}</span>
                  </div>
                )}
                {currentSlide.tag_right && (
                  <div className="bg-[#FFB627] px-3.5 py-1.5 rounded-full text-[#12355B] font-bold flex items-center gap-1.5 shadow-md">
                    <Sparkles className="w-3.5 h-3.5 text-[#12355B] shrink-0" />
                    <span>{currentSlide.tag_right}</span>
                  </div>
                )}
              </div>
            )}

            {/* Réseaux sociaux sur mobile (version compacte horizontale) */}
            <div className="flex md:hidden items-center gap-2.5 pt-2">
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
          <div className="absolute bottom-5 inset-x-0 z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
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

        <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-1.5 jm-logo-bar z-20" />
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          2. C'EST QUOI JEMENTORE ? (EXPLICATION DÉTAILLÉE + BOUTON EN SAVOIR PLUS)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F7FAFC] to-white py-16 sm:py-20 border-b border-slate-200/80">
        <div className="absolute inset-0 jm-dot-grid opacity-35 pointer-events-none" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <Reveal className="lg:col-span-7 space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                {siteSettings.about_badge}
              </span>

              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#12355B] leading-tight">
                {siteSettings.about_title}
              </h2>

              <FourPetalsAccent align="left" />

              <div className="space-y-3.5 text-sm sm:text-base text-slate-700 leading-relaxed">
                {siteSettings.about_content
                  .split(/\n{2,}/)
                  .map((p) => p.trim())
                  .filter(Boolean)
                  .map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                  <BookOpen className="w-4 h-4 text-[#0E7C86] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#12355B]">Suivi pédagogique</div>
                    <div className="text-[11px] text-slate-600">Objectifs &amp; carnet de liaison</div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                  <ShieldCheck className="w-4 h-4 text-[#F26B4F] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#12355B]">Protection mineurs</div>
                    <div className="text-[11px] text-slate-600">Dossiers anonymisés &amp; charte</div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                  <HeartHandshake className="w-4 h-4 text-[#FFB627] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-[#12355B]">100 % Solidaire</div>
                    <div className="text-[11px] text-slate-600">Transparence totale des dons</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  to="/a-propos"
                  className="jm-btn-shine group inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#12355B] hover:bg-[#0E7C86] text-white font-bold text-sm shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
                >
                  <span>En savoir plus</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/programmes"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0A6B74] hover:text-[#12355B] underline underline-offset-4 transition-colors"
                >
                  <span>Découvrir nos programmes scolaires</span>
                </Link>
              </div>
            </Reveal>

            <Reveal delay={120} className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-white p-2.5 shadow-[0_24px_60px_-20px_rgba(18,53,91,0.18)] group">
                <div className="relative rounded-2xl overflow-hidden">
                  <img
                    src={siteSettings.about_image || '/images/collaborative-learning.jpg'}
                    alt="Accompagnement collaboratif JeMentore"
                    className="w-full h-72 sm:h-80 lg:h-[380px] object-cover object-center group-hover:scale-[1.03] transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#12355B]/80 via-[#12355B]/15 to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFB627] text-[#12355B] text-[11px] font-bold">
                      {siteSettings.about_badge_image}
                    </span>
                    <p className="text-xs sm:text-sm font-medium text-slate-100 leading-snug">
                      {siteSettings.about_caption}
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          3. LES EFFECTIFS (GRANDS CHIFFRES AVEC + AU DÉBUT, SANS IMAGE)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold uppercase tracking-wider">
              <Users className="w-3.5 h-3.5" />
              Les effectifs &amp; repères
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#12355B]">
              La mobilisation en chiffres
            </h2>
            <FourPetalsAccent />
            <p className="text-sm sm:text-base text-slate-600">
              Un réseau humain engagé au quotidien entre les Comores et la France pour faire progresser chaque élève.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayedMetrics.map((m, idx) => {
            const style = metricStyles[idx % metricStyles.length];
            const Icon = getMetricIcon(m.icon, idx);
            const displayValue = formatStatWithPlus(m.value);
            return (
              <Reveal key={m.id} delay={idx * 90}>
                <article className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group h-full flex flex-col">
                  <div className={`h-1.5 w-full ${style.accent}`} aria-hidden="true" />

                  <div className="p-6 sm:p-7 flex-1 flex flex-col items-center text-center justify-between space-y-4">
                    <div className={`w-12 h-12 rounded-2xl ${style.iconBg} flex items-center justify-center group-hover:scale-110 transition-transform duration-300`}>
                      <Icon className="w-6 h-6" />
                    </div>

                    <div className="space-y-1.5">
                      <div className="font-display text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-[#12355B] tracking-tight leading-none group-hover:text-[#0E7C86] transition-colors">
                        <CountUpValue value={displayValue} />
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-[#12355B] pt-1">
                        {m.label}
                      </h3>
                    </div>

                    {m.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {m.description}
                      </p>
                    )}
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          4. MESSAGE DU DIRECTEUR (PLEINE LARGEUR)
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="relative w-full bg-[#12355B] text-white overflow-hidden">
        <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
        <div className="absolute inset-0 jm-dot-grid opacity-20 pointer-events-none" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="absolute -top-24 right-0 w-96 h-96 rounded-full bg-[#0E7C86]/25 blur-3xl pointer-events-none"
        />
        <img
          src="/logo-icon.png"
          alt=""
          aria-hidden="true"
          className="jm-watermark-drift pointer-events-none select-none hidden lg:block absolute -left-12 -bottom-12 w-72 h-auto brightness-0 invert opacity-[0.09]"
        />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 relative z-10">
          <Reveal>
            <div className="space-y-7">
              {/* En-tête : petite photo portrait + nom + fonction */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={siteSettings.director_photo || '/images/mentors-community.jpg'}
                    alt={siteSettings.director_name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover object-top border-2 border-[#FFB627] ring-4 ring-white/10 shadow-lg shrink-0"
                  />
                  <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold text-[#5EEAD4] uppercase tracking-wider">
                      <Quote className="w-3 h-3" />
                      Message du directeur
                    </span>
                    <div className="font-display font-bold text-lg sm:text-xl text-white leading-tight">
                      {siteSettings.director_name}
                    </div>
                    <div className="text-xs sm:text-sm text-[#FFB627] font-medium">
                      {siteSettings.director_role}
                    </div>
                  </div>
                </div>

                <Link
                  to="/a-propos"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/15 hover:bg-white text-white hover:text-[#12355B] border border-white/25 text-xs font-bold transition-all"
                >
                  <span>Notre histoire &amp; gouvernance</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Message pleine largeur */}
              <div className="space-y-4 border-t border-white/15 pt-6">
                <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-bold leading-snug text-white">
                  « {siteSettings.director_quote} »
                </h2>

                <div className="space-y-3 text-sm sm:text-base text-slate-200 leading-relaxed">
                  {siteSettings.director_message
                    .split(/\n{2,}/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
        <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════
          5. NOS DERNIÈRES ACTUALITÉS
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 text-[#0A6B74] text-xs font-bold uppercase tracking-wider">
                <FileText className="w-3.5 h-3.5" /> Vie associative &amp; Conseils
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#12355B]">
                Nos dernières actualités
              </h2>
              <p className="text-sm sm:text-base text-slate-600 max-w-xl">
                Suivez les actions menées sur le terrain aux Comores, nos bilans et nos conseils pédagogiques.
              </p>
            </div>
            <Link
              to="/actualites"
              className="group inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-200 hover:border-[#0E7C86] text-xs sm:text-sm font-bold text-[#0A6B74] hover:text-[#12355B] transition-all self-start sm:self-end"
            >
              <span>Toutes les actualités</span>
              <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>

        {articles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {articles.map((art, idx) => (
              <Reveal key={art.id} delay={idx * 100}>
                <article className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl hover:border-[#0E7C86] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group h-full">
                  <div>
                    <div className="h-48 w-full overflow-hidden bg-slate-100 relative">
                      <img
                        src={art.image_url || EFFECTIF_ILLUSTRATIONS[idx % EFFECTIF_ILLUSTRATIONS.length]}
                        alt={art.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-white/95 backdrop-blur-md text-[#12355B] font-bold text-[11px] shadow-xs">
                        {art.category_display || art.category}
                      </span>
                    </div>
                    <div className="p-6 space-y-3">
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
                      <span>Lire l'article complet</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-[#F7FAFC] p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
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
          6. AVIS PLEINE LARGEUR SANS PHOTO EN FOND + NAVIGATION PAR CLIC
      ════════════════════════════════════════════════════════════════════════ */}
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#F7FAFC] via-white to-[#FFF8EA] border-y border-slate-200/80 text-[#12355B]">
        <div className="absolute inset-0 jm-dot-grid opacity-40 pointer-events-none" aria-hidden="true" />
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#0E7C86]/10 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[#FFB627]/15 blur-3xl pointer-events-none"
        />

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl space-y-6">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0E7C86]/10 border border-[#0E7C86]/20 text-xs font-bold text-[#0A6B74] uppercase tracking-wider">
                  <Quote className="w-3.5 h-3.5 text-[#0E7C86]" />
                  Avis &amp; Témoignages
                </span>
                {activeTestimonial?.rating && (
                  <div className="inline-flex items-center gap-1" aria-label={`Note ${activeTestimonial.rating} sur 5`}>
                    {Array.from({ length: activeTestimonial.rating }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#FFB627] text-[#FFB627]" />
                    ))}
                  </div>
                )}
              </div>

              <blockquote className="font-display text-xl sm:text-2xl lg:text-3xl font-bold leading-relaxed text-[#12355B]">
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
                    className="w-14 h-14 rounded-full object-cover border-2 border-[#0E7C86] shadow-md shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#12355B] text-white flex items-center justify-center font-bold shadow-md shrink-0">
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
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs text-slate-700 font-medium shadow-2xs">
                    <MapPin className="w-3.5 h-3.5 text-[#F26B4F]" />
                    {activeTestimonial.location}
                  </span>
                )}
              </div>
            </div>

            {/* Contrôles clic Précédent / Avis suivant */}
            <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handlePrevTestimonial}
                  aria-label="Avis précédent"
                  className="p-3 rounded-full bg-white hover:bg-[#12355B] text-[#12355B] hover:text-white border border-slate-200 shadow-xs transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextTestimonial}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#12355B] hover:bg-[#0E7C86] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
                >
                  <span>Avis suivant</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Indicateurs cliquables */}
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
          <div className="rounded-3xl bg-[#12355B] text-white p-8 sm:p-14 text-center space-y-6 shadow-[0_28px_65px_-20px_rgba(18,53,91,0.5)] relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 jm-logo-bar" aria-hidden="true" />
            <img
              src="/logo-icon.png"
              alt=""
              aria-hidden="true"
              className="jm-watermark-drift pointer-events-none select-none absolute -left-12 -bottom-12 w-64 sm:w-80 h-auto brightness-0 invert opacity-[0.14]"
            />

            <h2 className="font-display text-2xl sm:text-4xl font-bold max-w-2xl mx-auto text-white relative z-10">
              {siteSettings.cta_title}
            </h2>
            <p className="max-w-xl mx-auto text-slate-200 text-sm sm:text-base relative z-10 leading-relaxed">
              {siteSettings.cta_subtitle}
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
