import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { resolveUserAvatar } from '../utils/avatar';
import {
  Menu,
  X,
  User as UserIcon,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  HeartHandshake,
  TrendingUp,
  FileText,
  Heart,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Info,
  PhoneCall,
  Award,
  ArrowRight,
  PlusCircle,
  LayoutDashboard,
  Briefcase,
} from 'lucide-react';

const ABOUT_LINKS = [
  {
    to: '/a-propos',
    label: 'À Propos & Histoire',
    desc: 'Notre mission, genèse associative et équipe',
    Icon: Info,
    iconWrap: 'bg-[#0E7C86]/10 text-[#0E7C86] group-hover:bg-[#0E7C86] group-hover:text-white',
    hoverRow: 'hover:bg-slate-50',
  },
  {
    to: '/programmes',
    label: 'Programmes Scolaires',
    desc: 'Accompagnement Primaire, Collège et Lycée',
    Icon: GraduationCap,
    iconWrap: 'bg-[#FFB627]/20 text-[#12355B] group-hover:bg-[#FFB627]',
    hoverRow: 'hover:bg-slate-50',
  },
  {
    to: '/rapport-impact',
    label: "Rapport d'Impact",
    desc: 'Bilan officiel consolidé et indicateurs clés',
    Icon: Award,
    iconWrap: 'bg-[#0E7C86]/10 text-[#0A6B74] group-hover:bg-[#0A6B74] group-hover:text-white',
    hoverRow: 'hover:bg-slate-50',
  },
  {
    to: '/charte-ethique',
    label: 'Charte Éthique & Mineurs',
    desc: 'Cadre déontologique et sauvegarde des élèves',
    Icon: ShieldCheck,
    iconWrap: 'bg-[#F26B4F]/15 text-[#F26B4F] group-hover:bg-[#F26B4F] group-hover:text-white',
    hoverRow: 'hover:bg-[#FFF4F1]',
  },
  {
    to: '/signalement-protection',
    label: 'Protection des mineurs',
    desc: 'Canal confidentiel de signalement (membres)',
    Icon: ShieldAlert,
    iconWrap: 'bg-[#F26B4F]/15 text-[#D95338] group-hover:bg-[#D95338] group-hover:text-white',
    hoverRow: 'hover:bg-[#FFF4F1]',
  },
];

const MISSION_LINKS = [
  {
    to: '/missions',
    label: 'Voir les missions',
    desc: 'Parcourir tous les appels à bénévoles ouverts',
    Icon: Briefcase,
    iconWrap: 'bg-[#0E7C86]/10 text-[#0E7C86] group-hover:bg-[#0E7C86] group-hover:text-white',
    hoverRow: 'hover:bg-slate-50',
  },
  {
    to: '/publier-mission',
    label: 'Publier une mission',
    desc: 'Déposer gratuitement un appel à bénévoles',
    Icon: PlusCircle,
    iconWrap: 'bg-[#FFB627]/25 text-[#12355B] group-hover:bg-[#FFB627]',
    hoverRow: 'hover:bg-slate-50',
  },
  {
    to: '/devenir-benevole',
    label: 'Devenir bénévole',
    desc: 'Proposer vos matières et créneaux de tutorat',
    Icon: HeartHandshake,
    iconWrap: 'bg-[#12355B]/10 text-[#12355B] group-hover:bg-[#12355B] group-hover:text-white',
    hoverRow: 'hover:bg-slate-50',
  },
];

const DIRECT_NAV_ITEMS = [
  { to: '/actualites', label: 'Actualités', mobileLabel: 'Actualités & Bilans', Icon: FileText, iconCls: 'text-slate-600' },
  { to: '/contact', label: 'Contact', mobileLabel: 'Contact & Relais locaux', Icon: PhoneCall, iconCls: 'text-slate-600' },
];

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'about' | 'missions' | null>(null);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(false);
  const [mobileMissionsOpen, setMobileMissionsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const navContainerRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const location = useLocation();
  const navigate = useNavigate();

  const isCurrent = useCallback((path: string) => location.pathname === path, [location.pathname]);
  const isAboutActive = [
    '/a-propos',
    '/programmes',
    '/charte-ethique',
    '/rapport-impact',
    '/signalement-protection',
  ].includes(location.pathname);
  const isMissionsActive =
    location.pathname.startsWith('/missions') ||
    location.pathname === '/publier-mission' ||
    location.pathname === '/devenir-benevole' ||
    location.pathname === '/configurer-profil';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenMenu(null);
    setMobileAboutOpen(isAboutActive);
    setMobileMissionsOpen(isMissionsActive);
  }, [location.pathname, location.hash, isAboutActive, isMissionsActive]);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const openDropdown = (key: 'about' | 'missions') => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    setOpenMenu(key);
  };

  const scheduleCloseDropdown = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 150);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const dashboardLabel =
    user?.role === 'VOLUNTEER'
      ? 'Portail Mentor'
      : user?.role === 'COORDINATOR'
      ? 'Coordination'
      : user?.role === 'ISLAND_MANAGER'
      ? 'Bureau Insulaire'
      : user?.role === 'CITY_MANAGER'
      ? 'Bureau Municipal'
      : user?.role === 'ADMIN'
      ? 'Contrôle National'
      : user?.role === 'TECH'
      ? 'Contrôle Tech'
      : user?.role === 'SAFEGUARDING_OFFICER'
      ? 'Protection'
      : user?.role === 'STUDENT'
      ? 'Espace Élève'
      : user?.role === 'PARENT' || user?.role === 'TEACHER'
      ? 'Espace Famille'
      : 'Mon compte';

  const isDarkHeroRoute =
    isCurrent('/') ||
    isCurrent('/a-propos') ||
    isCurrent('/programmes') ||
    isCurrent('/faire-un-don') ||
    isCurrent('/devenir-benevole') ||
    isCurrent('/configurer-profil') ||
    isCurrent('/publier-mission') ||
    isCurrent('/charte-ethique') ||
    isCurrent('/signalement-protection') ||
    location.pathname.startsWith('/missions/');

  const isAtTop = !scrolled && !mobileMenuOpen;
  const isTransparent = isAtTop && isDarkHeroRoute;
  const isLightTransparent = isAtTop && !isDarkHeroRoute;

  const navPillCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-2.5 xl:px-3.5 py-1.5 rounded-full transition-all duration-200 ${
      active
        ? 'bg-[var(--jm-segmented-active)] text-[var(--jm-text)] font-bold shadow-xs'
        : isTransparent
        ? 'text-white/95 hover:text-white hover:bg-white/15'
        : 'text-[var(--jm-text-muted)] hover:text-[var(--jm-text)] hover:bg-[var(--jm-surface)]/75'
    }`;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 w-full transition-all duration-300 ${
        isTransparent
          ? 'bg-gradient-to-b from-[#12355B]/65 via-[#12355B]/25 to-transparent'
          : isLightTransparent
          ? 'bg-transparent'
          : 'border-b shadow-[var(--jm-shadow-sm)]'
      }`}
      style={
        !isTransparent && !isLightTransparent
          ? {
              background: 'var(--jm-surface-glass)',
              backdropFilter: 'saturate(180%) blur(20px)',
              WebkitBackdropFilter: 'saturate(180%) blur(20px)',
              borderColor: 'var(--jm-border)',
            }
          : undefined
      }
    >
      <nav aria-label="Navigation principale" className="relative" ref={navContainerRef}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between gap-2 xl:gap-3 transition-all duration-300 ${
              scrolled ? 'h-16' : 'h-[74px]'
            }`}
          >
            {/* 1. Logo officiel */}
            <Link
              to="/"
              className="flex items-center min-w-0 shrink group py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-[#0E7C86]"
            >
              <BrandLogo
                variant={isTransparent ? 'dark' : 'light'}
                className="h-8 sm:h-10 xl:h-11 w-auto max-w-[145px] sm:max-w-none object-contain transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </Link>

            {/* 2. Menu central Desktop en pilule */}
            <div
              className={`hidden lg:flex items-center gap-0.5 p-1 rounded-full text-xs xl:text-[13px] font-semibold whitespace-nowrap transition-colors duration-300 ${
                isTransparent
                  ? 'bg-white/15 backdrop-blur-md border border-white/25'
                  : 'border'
              }`}
              style={
                !isTransparent
                  ? {
                      backgroundColor: 'var(--jm-segmented-bg)',
                      borderColor: 'var(--jm-border)',
                      backdropFilter: isLightTransparent ? 'blur(14px)' : undefined,
                    }
                  : undefined
              }
            >
              <Link to="/" className={navPillCls(isCurrent('/'))}>
                {isCurrent('/') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                )}
                <span>Accueil</span>
              </Link>

              {/* Dropdown "L'Association" */}
              <div
                className="relative"
                onMouseEnter={() => openDropdown('about')}
                onMouseLeave={scheduleCloseDropdown}
              >
                <button
                  type="button"
                  onClick={() => setOpenMenu((prev) => (prev === 'about' ? null : 'about'))}
                  aria-expanded={openMenu === 'about'}
                  aria-haspopup="true"
                  className={`${navPillCls(isAboutActive || openMenu === 'about')} cursor-pointer`}
                >
                  {isAboutActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                  )}
                  <span>L'Association</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      openMenu === 'about'
                        ? 'rotate-180 text-[#0E7C86]'
                        : isTransparent && !isAboutActive
                        ? 'text-white/80'
                        : 'text-slate-500'
                    }`}
                  />
                </button>

                {openMenu === 'about' && (
                  <div
                    role="menu"
                    className="jm-dropdown-in jm-apple-card absolute left-0 mt-2.5 w-80 shadow-[var(--jm-shadow-md)] overflow-hidden z-50"
                  >
                    <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
                    <div className="p-2.5 space-y-1">
                      {ABOUT_LINKS.map((sub, idx) => {
                        const SubIcon = sub.Icon;
                        return (
                          <React.Fragment key={sub.to}>
                            {idx === 3 && <div className="my-1.5 border-t border-slate-100" />}
                            <Link
                              to={sub.to}
                              onClick={() => setOpenMenu(null)}
                              role="menuitem"
                              className={`flex items-center justify-between gap-3 p-2.5 rounded-2xl ${sub.hoverRow} transition-colors group`}
                            >
                              <div className="flex items-start gap-3">
                                <div
                                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${sub.iconWrap}`}
                                >
                                  <SubIcon className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="text-xs font-bold text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                                    {sub.label}
                                  </div>
                                  <div className="text-[11px] text-slate-600 leading-snug whitespace-normal">
                                    {sub.desc}
                                  </div>
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                            </Link>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Dropdown "Missions" (inclut Voir les missions & Publier une mission) */}
              <div
                className="relative"
                onMouseEnter={() => openDropdown('missions')}
                onMouseLeave={scheduleCloseDropdown}
              >
                <button
                  type="button"
                  onClick={() => setOpenMenu((prev) => (prev === 'missions' ? null : 'missions'))}
                  aria-expanded={openMenu === 'missions'}
                  aria-haspopup="true"
                  className={`${navPillCls(isMissionsActive || openMenu === 'missions')} cursor-pointer`}
                >
                  {isMissionsActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                  )}
                  <span>Missions</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      openMenu === 'missions'
                        ? 'rotate-180 text-[#0E7C86]'
                        : isTransparent && !isMissionsActive
                        ? 'text-white/80'
                        : 'text-slate-500'
                    }`}
                  />
                </button>

                {openMenu === 'missions' && (
                  <div
                    role="menu"
                    className="jm-dropdown-in jm-apple-card absolute left-0 mt-2.5 w-80 shadow-[var(--jm-shadow-md)] overflow-hidden z-50"
                  >
                    <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
                    <div className="p-2.5 space-y-1">
                      {MISSION_LINKS.map((sub) => {
                        const SubIcon = sub.Icon;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setOpenMenu(null)}
                            role="menuitem"
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-2xl ${sub.hoverRow} transition-colors group`}
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${sub.iconWrap}`}
                              >
                                <SubIcon className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                                  {sub.label}
                                </div>
                                <div className="text-[11px] text-slate-600 leading-snug whitespace-normal">
                                  {sub.desc}
                                </div>
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {DIRECT_NAV_ITEMS.map((item) => (
                <Link key={item.to} to={item.to} className={navPillCls(isCurrent(item.to))}>
                  {isCurrent(item.to) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>

            {/* 3. Actions Desktop (Droite) : Don, Mon compte */}
            <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0 whitespace-nowrap">
              <Link
                to="/faire-un-don"
                className={`group inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-2 rounded-full border-2 font-semibold text-xs transition-all active:scale-[0.98] ${
                  isTransparent
                    ? 'border-white/40 bg-white/10 backdrop-blur-md hover:bg-white/20 hover:border-[#FFB627] text-white'
                    : 'border-[#12355B]/15 hover:border-[#F26B4F] hover:bg-[#FFF4F1] text-[#12355B]'
                }`}
                title="Soutenir l'action bénévole"
              >
                <Heart className="w-3.5 h-3.5 text-[#F26B4F] fill-[#F26B4F] transition-transform group-hover:scale-110" />
                <span className="hidden xl:inline">Faire un don</span>
                <span className="xl:hidden">Don</span>
              </Link>

              {isAuthenticated ? (
                <div className="flex items-center gap-1">
                  <Link
                    to="/profil"
                    title="Modifier mon profil et ma photo"
                    aria-label="Mon profil"
                    className={`inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                      isCurrent('/profil')
                        ? 'bg-white text-[#12355B] shadow-xs'
                        : isTransparent
                        ? 'bg-white/15 backdrop-blur-md border border-white/25 text-white hover:bg-white/25'
                        : 'bg-slate-100 hover:bg-slate-200 text-[#12355B]'
                    }`}
                  >
                    <img
                      src={resolveUserAvatar(user)}
                      alt={user?.first_name || user?.username || 'Profil'}
                      className="w-6 h-6 rounded-full object-cover object-top border border-[#0E7C86] bg-white"
                    />
                    <span className="hidden xl:inline">Profil</span>
                  </Link>
                  <Link
                    to="/dashboard"
                    className={`inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-2 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white font-semibold text-xs shadow-xs transition-colors ${
                      isTransparent ? 'border border-white/25' : ''
                    }`}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#FFB627]" />
                    <span className="hidden xl:inline">{dashboardLabel}</span>
                    <span className="xl:hidden">Espace</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Se déconnecter"
                    aria-label="Se déconnecter"
                    className={`p-2 rounded-full transition-colors cursor-pointer ${
                      isTransparent
                        ? 'text-white/85 hover:text-[#FFB627] hover:bg-white/15'
                        : 'text-slate-500 hover:text-[#D95338] hover:bg-[#FFF4F1]'
                    }`}
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  className={`inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-2 rounded-full font-semibold text-xs transition-colors ${
                    isCurrent('/login')
                      ? 'bg-[#12355B] text-white shadow-xs'
                      : isTransparent
                      ? 'bg-white/15 backdrop-blur-md border border-white/25 hover:bg-white text-white hover:text-[#12355B]'
                      : 'bg-slate-100 hover:bg-[#12355B] text-[#12355B] hover:text-white'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>Mon compte</span>
                </Link>
              )}
            </div>

            {/* 4. Actions Mobile & Tablette (< 1024px) */}
            <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 shrink-0">
              <Link
                to="/faire-un-don"
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-2 text-xs font-bold transition-colors ${
                  isTransparent
                    ? 'border-white/40 bg-white/10 backdrop-blur-md text-white hover:border-[#FFB627]'
                    : 'border-[#12355B]/15 hover:border-[#F26B4F] text-[#12355B]'
                }`}
              >
                <Heart className="w-3 h-3 text-[#F26B4F] fill-[#F26B4F]" />
                <span>Don</span>
              </Link>

              <Link
                to={isAuthenticated ? '/dashboard' : '/login'}
                aria-label={isAuthenticated ? dashboardLabel : 'Mon compte'}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#12355B] text-white text-xs font-semibold ${
                  isTransparent ? 'border border-white/25' : ''
                }`}
              >
                {isAuthenticated ? (
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#FFB627]" />
                ) : (
                  <UserIcon className="w-3.5 h-3.5 text-[#FFB627]" />
                )}
                <span>{isAuthenticated ? 'Espace' : 'Compte'}</span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isTransparent
                    ? 'text-white bg-white/15 backdrop-blur-md border-white/25 hover:bg-white/25'
                    : 'text-[#12355B] hover:bg-slate-100 border-slate-200'
                }`}
                aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Liseré 4 couleurs du logo */}
        <div
          className={`h-[2px] w-full jm-logo-bar transition-opacity duration-300 ${
            isAtTop ? 'opacity-0' : 'opacity-90'
          }`}
          aria-hidden="true"
        />

        {/* ── 5. Menu Mobile & Tablette ── */}
        {mobileMenuOpen && (
          <div className="lg:hidden">
            <div
              className="fixed inset-x-0 bottom-0 top-16 sm:top-[74px] bg-[#12355B]/45 backdrop-blur-xs z-40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />

            <div className="jm-dropdown-in absolute top-full left-0 right-0 bg-white border-b border-slate-200 shadow-2xl px-4 sm:px-6 pt-4 pb-8 space-y-4 max-h-[calc(100dvh-5rem)] overflow-y-auto z-50 text-[#12355B]">
              {/* Compte membre */}
              <div>
                {isAuthenticated ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Link
                        to="/dashboard"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#12355B] text-white font-bold text-xs shadow-xs"
                      >
                        <LayoutDashboard className="w-3.5 h-3.5 text-[#FFB627] shrink-0" />
                        <span className="truncate">{dashboardLabel}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          handleLogout();
                        }}
                        className="px-3.5 py-2.5 rounded-full border border-[#F26B4F]/40 text-[#D95338] text-xs font-bold hover:bg-[#FFF4F1] cursor-pointer"
                      >
                        Déconnexion
                      </button>
                    </div>
                    <Link
                      to="/profil"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-full border border-slate-200 bg-slate-50 text-[#12355B] font-bold text-xs hover:bg-slate-100"
                    >
                      <img
                        src={resolveUserAvatar(user)}
                        alt={user?.first_name || user?.username || 'Profil'}
                        className="w-5 h-5 rounded-full object-cover object-top bg-white border border-slate-200"
                      />
                      <span>Mon profil &amp; ma photo</span>
                    </Link>
                  </div>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white font-bold text-xs shadow-xs transition-colors"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#FFB627]" />
                    <span>Mon compte / Se connecter</span>
                  </Link>
                )}
              </div>

              {/* Navigation principale */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[#0E7C86] uppercase tracking-wider px-2">
                  Navigation
                </div>

                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent('/')
                      ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold'
                      : 'text-[#12355B] hover:bg-slate-100'
                  }`}
                >
                  Accueil
                </Link>

                {/* Accordéon "L'Association" */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => setMobileAboutOpen((prev) => !prev)}
                    aria-expanded={mobileAboutOpen}
                    className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-bold text-[#12355B] cursor-pointer"
                  >
                    <span className="uppercase tracking-wider">L'Association</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                        mobileAboutOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {mobileAboutOpen && (
                    <div className="space-y-0.5 pt-1 pl-1">
                      {ABOUT_LINKS.map((sub) => {
                        const SubIcon = sub.Icon;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                              isCurrent(sub.to)
                                ? 'text-[#0A6B74] font-bold bg-white shadow-xs'
                                : 'text-[#12355B] hover:bg-white'
                            }`}
                          >
                            <SubIcon className="w-4 h-4 text-[#0E7C86] shrink-0" />
                            <span>{sub.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Accordéon "Missions" */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => setMobileMissionsOpen((prev) => !prev)}
                    aria-expanded={mobileMissionsOpen}
                    className="w-full flex items-center justify-between px-2 py-1.5 text-xs font-bold text-[#12355B] cursor-pointer"
                  >
                    <span className="uppercase tracking-wider">Missions</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                        mobileMissionsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {mobileMissionsOpen && (
                    <div className="space-y-0.5 pt-1 pl-1">
                      {MISSION_LINKS.map((sub) => {
                        const SubIcon = sub.Icon;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setMobileMenuOpen(false)}
                            className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                              isCurrent(sub.to)
                                ? 'text-[#0A6B74] font-bold bg-white shadow-xs'
                                : 'text-[#12355B] hover:bg-white'
                            }`}
                          >
                            <SubIcon className="w-4 h-4 text-[#0E7C86] shrink-0" />
                            <span>{sub.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>

                {DIRECT_NAV_ITEMS.map(({ to, mobileLabel, Icon, iconCls }) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      isCurrent(to)
                        ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold'
                        : 'text-[#12355B] hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${iconCls}`} />
                    <span>{mobileLabel}</span>
                  </Link>
                ))}
              </div>

              {/* Section CTAs */}
              <div className="pt-3 border-t border-slate-200 space-y-2.5">
                <Link
                  to="/demande-soutien"
                  onClick={() => setMobileMenuOpen(false)}
                  className="jm-btn-shine w-full flex items-center justify-center gap-2 py-3 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-sm shadow-sm"
                >
                  <span>Trouver un mentor</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  to="/devenir-benevole"
                  onClick={() => setMobileMenuOpen(false)}
                  className="jm-btn-shine w-full flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs shadow-xs"
                >
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>Devenir bénévole</span>
                </Link>

                <Link
                  to="/faire-un-don"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full border-2 border-[#12355B]/15 hover:border-[#F26B4F] text-[#12355B] font-semibold text-xs transition-colors"
                >
                  <Heart className="w-3.5 h-3.5 text-[#F26B4F] fill-[#F26B4F]" />
                  <span>Faire un don solidaire</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
};
