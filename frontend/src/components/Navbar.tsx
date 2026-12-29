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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C86] focus-visible:ring-offset-2 focus-visible:ring-offset-white';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'about' | 'missions' | 'account' | null>(null);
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

  const navLinkCls = (active: boolean) =>
    `relative inline-flex items-center gap-1 py-2 rounded-md transition-colors duration-150 ${FOCUS_RING} ${
      active
        ? 'text-[#111827] font-semibold'
        : 'text-[#374151] hover:text-[#111827] font-medium'
    }`;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 w-full transition-shadow duration-200 ${
        scrolled ? 'shadow-[0_1px_3px_rgba(15,23,42,0.06)]' : ''
      }`}
      style={{
        backgroundColor: 'rgba(255, 255, 255, 0.86)',
        backdropFilter: 'saturate(180%) blur(16px)',
        WebkitBackdropFilter: 'saturate(180%) blur(16px)',
        borderBottom: '1px solid rgba(15, 23, 42, 0.08)',
      }}
    >
      <nav aria-label="Navigation principale" className="relative" ref={navContainerRef}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between gap-4 transition-[height] duration-200 ${
              scrolled ? 'h-16' : 'h-16 sm:h-[74px]'
            }`}
          >
            {/* 1. Gauche : Logo JeMentore (micro-sous-texte masqué quand hauteur <= 64px) */}
            <Link
              to="/"
              className={`flex items-center min-w-0 shrink group py-1 rounded-xl ${FOCUS_RING}`}
            >
              {scrolled ? (
                <BrandLogo variant="light" hideTagline className="h-8" />
              ) : (
                <>
                  <BrandLogo variant="light" hideTagline className="sm:hidden h-8" />
                  <BrandLogo
                    variant="light"
                    className="hidden sm:block h-10 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                  />
                </>
              )}
            </Link>

            {/* 2. Centre : Liens en texte plat espacé avec indicateur actif discret */}
            <div className="hidden lg:flex items-center gap-6 xl:gap-7 text-[13px] xl:text-sm whitespace-nowrap">
              <Link to="/" className={navLinkCls(isCurrent('/'))}>
                <span>Accueil</span>
                {isCurrent('/') && (
                  <span
                    className="absolute inset-x-0.5 -bottom-0.5 h-[2px] rounded-full bg-[#0E7C86]"
                    aria-hidden="true"
                  />
                )}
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
                  className={`${navLinkCls(isAboutActive || openMenu === 'about')} cursor-pointer`}
                >
                  <span>L'Association</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      openMenu === 'about' ? 'rotate-180 text-[#0E7C86]' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  {isAboutActive && (
                    <span
                      className="absolute inset-x-0.5 -bottom-0.5 h-[2px] rounded-full bg-[#0E7C86]"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {openMenu === 'about' && (
                  <div
                    role="menu"
                    className="jm-dropdown-in absolute left-0 mt-2.5 w-80 rounded-2xl bg-white border border-[rgba(15,23,42,0.08)] shadow-[0_12px_32px_rgba(15,23,42,0.12)] overflow-hidden z-50"
                  >
                    <div className="p-2 space-y-0.5">
                      {ABOUT_LINKS.map((sub, idx) => {
                        const SubIcon = sub.Icon;
                        return (
                          <React.Fragment key={sub.to}>
                            {idx === 3 && <div className="my-1.5 border-t border-slate-100" />}
                            <Link
                              to={sub.to}
                              onClick={() => setOpenMenu(null)}
                              role="menuitem"
                              className={`flex items-center justify-between gap-3 p-2.5 rounded-xl ${sub.hoverRow} transition-colors group ${FOCUS_RING}`}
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
                  className={`${navLinkCls(isMissionsActive || openMenu === 'missions')} cursor-pointer`}
                >
                  <span>Missions</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      openMenu === 'missions' ? 'rotate-180 text-[#0E7C86]' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  {isMissionsActive && (
                    <span
                      className="absolute inset-x-0.5 -bottom-0.5 h-[2px] rounded-full bg-[#0E7C86]"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {openMenu === 'missions' && (
                  <div
                    role="menu"
                    className="jm-dropdown-in absolute left-0 mt-2.5 w-80 rounded-2xl bg-white border border-[rgba(15,23,42,0.08)] shadow-[0_12px_32px_rgba(15,23,42,0.12)] overflow-hidden z-50"
                  >
                    <div className="p-2 space-y-0.5">
                      {MISSION_LINKS.map((sub) => {
                        const SubIcon = sub.Icon;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setOpenMenu(null)}
                            role="menuitem"
                            className={`flex items-center justify-between gap-3 p-2.5 rounded-xl ${sub.hoverRow} transition-colors group ${FOCUS_RING}`}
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

              {DIRECT_NAV_ITEMS.map((item) => {
                const active = isCurrent(item.to);
                return (
                  <Link key={item.to} to={item.to} className={navLinkCls(active)}>
                    <span>{item.label}</span>
                    {active && (
                      <span
                        className="absolute inset-x-0.5 -bottom-0.5 h-[2px] rounded-full bg-[#0E7C86]"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </div>

            {/* 3. Droite Desktop : CTA "Faire un don" + Menu compte unique (ou "Mon compte") */}
            <div className="hidden lg:flex items-center gap-2.5 shrink-0 whitespace-nowrap">
              <Link
                to="/faire-un-don"
                className={`group inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white font-semibold text-xs shadow-xs transition-all active:scale-[0.98] ${FOCUS_RING}`}
                title="Soutenir l'action bénévole"
              >
                <Heart
                  className="w-3.5 h-3.5 text-[#FFB627] fill-[#FFB627] transition-transform group-hover:scale-110"
                  aria-hidden="true"
                />
                <span>Faire un don</span>
              </Link>

              {isAuthenticated ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenMenu((prev) => (prev === 'account' ? null : 'account'))}
                    aria-expanded={openMenu === 'account'}
                    aria-haspopup="menu"
                    aria-label="Menu du compte"
                    className={`inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border border-[rgba(15,23,42,0.12)] bg-white/90 hover:bg-white text-[#111827] text-xs font-semibold transition-colors cursor-pointer ${FOCUS_RING}`}
                  >
                    <img
                      src={resolveUserAvatar(user)}
                      alt={user?.first_name || user?.username || 'Profil'}
                      className="w-6 h-6 rounded-full object-cover object-top border border-slate-200 bg-white"
                    />
                    <span className="max-w-[120px] truncate">
                      {user?.first_name?.trim() || dashboardLabel}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${
                        openMenu === 'account' ? 'rotate-180 text-[#0E7C86]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {openMenu === 'account' && (
                    <div
                      role="menu"
                      aria-label="Options du compte"
                      className="jm-dropdown-in absolute right-0 mt-2.5 w-60 rounded-2xl bg-white border border-[rgba(15,23,42,0.08)] shadow-[0_12px_32px_rgba(15,23,42,0.12)] overflow-hidden z-50 p-1.5"
                    >
                      <div className="px-3 py-2 border-b border-slate-100 mb-1">
                        <div className="text-xs font-bold text-[#111827] truncate">
                          {[user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
                            user?.username ||
                            'Compte membre'}
                        </div>
                        <div className="text-[11px] font-medium text-[#0A6B74] truncate">
                          {dashboardLabel}
                        </div>
                      </div>

                      <Link
                        to="/dashboard"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#111827] hover:bg-slate-50 transition-colors ${FOCUS_RING}`}
                      >
                        <LayoutDashboard className="w-4 h-4 text-[#0A6B74] shrink-0" aria-hidden="true" />
                        <span>{dashboardLabel}</span>
                      </Link>

                      <Link
                        to="/profil"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#111827] hover:bg-slate-50 transition-colors ${FOCUS_RING}`}
                      >
                        <UserIcon className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                        <span>Profil</span>
                      </Link>

                      <div className="my-1 border-t border-slate-100" />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenu(null);
                          handleLogout();
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer text-left ${FOCUS_RING}`}
                      >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Déconnexion</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  to="/login"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[rgba(15,23,42,0.14)] font-semibold text-xs transition-colors ${FOCUS_RING} ${
                    isCurrent('/login')
                      ? 'bg-[#F3F4F6] text-[#111827] border-[rgba(15,23,42,0.25)]'
                      : 'bg-white/85 hover:bg-white text-[#111827]'
                  }`}
                >
                  <UserIcon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                  <span>Mon compte</span>
                </Link>
              )}
            </div>

            {/* 4. Actions Mobile & Tablette (< 1024px) */}
            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <Link
                to="/faire-un-don"
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#12355B] hover:bg-[#0F2C4D] text-white text-xs font-semibold transition-colors ${FOCUS_RING}`}
              >
                <Heart className="w-3 h-3 text-[#FFB627] fill-[#FFB627]" aria-hidden="true" />
                <span>Don</span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className={`p-2 rounded-xl border border-[rgba(15,23,42,0.14)] bg-white/85 hover:bg-white text-[#111827] transition-colors cursor-pointer ${FOCUS_RING}`}
                aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* ── 5. Menu Mobile & Tablette ── */}
        {mobileMenuOpen && (
          <div className="lg:hidden">
            <div
              className="fixed inset-x-0 bottom-0 top-16 bg-[#12355B]/45 backdrop-blur-xs z-40"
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
