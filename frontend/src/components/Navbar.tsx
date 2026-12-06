import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [aboutDropdownOpen, setAboutDropdownOpen] = useState(false);
  const [mobileAboutOpen, setMobileAboutOpen] = useState(true);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAboutDropdownOpen(false);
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
        setAboutDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setAboutDropdownOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const handleMouseEnter = () => {
    if (dropdownTimeoutRef.current) {
      clearTimeout(dropdownTimeoutRef.current);
    }
    setAboutDropdownOpen(true);
  };

  const handleMouseLeave = () => {
    dropdownTimeoutRef.current = setTimeout(() => {
      setAboutDropdownOpen(false);
    }, 150);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isCurrent = useCallback((path: string) => location.pathname === path, [location.pathname]);
  const isAboutActive = ['/a-propos', '/programmes', '/charte-ethique', '/rapport-impact'].includes(
    location.pathname
  );

  const navPillCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 rounded-full transition-all duration-200 ${
      active
        ? 'bg-white text-[#12355B] font-bold shadow-xs'
        : 'text-[#12355B]/80 hover:text-[#12355B] hover:bg-white/60'
    }`;

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-300 ${
        scrolled
          ? 'bg-white/90 backdrop-blur-lg shadow-[0_12px_36px_-14px_rgba(18,53,91,0.16)]'
          : 'bg-white/95 backdrop-blur-md shadow-2xs'
      }`}
    >
      {/* ── 1. Bandeau supérieur institutionnel ── */}
      <aside aria-label="Bandeau officiel" className="bg-[#0F2C4D] text-slate-200 text-xs border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-4">
          {/* Gauche : statut plateforme */}
          <div className="flex items-center gap-2 text-[11px] sm:text-xs min-w-0">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FFB627] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FFB627]"></span>
            </span>
            <span className="font-medium text-white/90 hidden md:inline truncate">
              Plateforme associative &bull; Soutien scolaire gratuit Comores &ndash; France
            </span>
            <span className="font-medium text-white/90 md:hidden">JeMentore</span>
          </div>

          {/* Droite : actions rapides */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              to="/publier-mission"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                isCurrent('/publier-mission')
                  ? 'bg-[#FFB627] text-[#12355B] font-bold shadow-xs'
                  : 'text-white/95 hover:text-[#FFB627] bg-white/[0.08] hover:bg-white/[0.15] border border-white/10'
              }`}
            >
              <PlusCircle className="w-3 h-3 text-[#FFB627]" />
              <span className="hidden sm:inline">Publier une mission</span>
              <span className="sm:hidden">Publier</span>
            </Link>

            <span className="text-white/20 hidden sm:inline">|</span>

            <Link
              to="/signalement-protection"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] text-white/90 hover:text-[#FFB627] hover:bg-white/10 font-semibold transition-colors"
              title="Canal confidentiel de protection des mineurs"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#F26B4F] shrink-0" />
              <span className="hidden sm:inline">Protection des mineurs</span>
              <span className="sm:hidden">Protection</span>
            </Link>

            <span className="text-white/20 hidden sm:inline">|</span>

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-white bg-white/[0.14] hover:bg-white/[0.22] border border-white/15 transition-all"
                >
                  <LayoutDashboard className="w-3 h-3 text-[#FFB627]" />
                  <span>
                    {user?.role === 'VOLUNTEER'
                      ? 'Portail Bénévole'
                      : user?.role === 'COORDINATOR'
                      ? 'Coordination'
                      : user?.role === 'PARENT'
                      ? 'Espace Famille'
                      : 'Mon compte'}
                  </span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-semibold text-white/80 hover:text-[#F26B4F] hover:bg-white/10 transition-colors cursor-pointer"
                  title="Se déconnecter"
                >
                  <LogOut className="w-3 h-3" />
                  <span className="hidden md:inline">Déconnexion</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-white bg-white/[0.14] hover:bg-white/[0.22] border border-white/15 transition-all"
              >
                <UserIcon className="w-3 h-3 text-[#FFB627]" />
                <span>Mon compte</span>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* ── 2. Navigation principale ── */}
      <nav aria-label="Navigation principale">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between gap-3 lg:gap-4 transition-all duration-300 ${
              scrolled ? 'h-[68px]' : 'h-[76px]'
            }`}
          >
            {/* Logo officiel 48 px */}
            <Link
              to="/"
              className="flex items-center gap-3 shrink-0 group py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-[#0E7C86]"
            >
              <img
                src="/logo.png"
                alt="JeMentore — Apprendre • Évoluer • Réussir"
                className="h-10 sm:h-11 xl:h-12 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </Link>

            {/* Navigation Desktop en barre pilule élégante */}
            <div className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-slate-100/85 border border-slate-200/80 text-xs xl:text-[13px] font-semibold whitespace-nowrap">
              <Link to="/" className={navPillCls(isCurrent('/'))}>
                {isCurrent('/') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                )}
                <span>Accueil</span>
              </Link>

              {/* Menu Déroulant "L'Association" */}
              <div
                className="relative"
                ref={dropdownRef}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                <button
                  type="button"
                  onClick={() => setAboutDropdownOpen(!aboutDropdownOpen)}
                  aria-expanded={aboutDropdownOpen}
                  aria-haspopup="true"
                  className={`${navPillCls(isAboutActive || aboutDropdownOpen)} cursor-pointer`}
                >
                  {isAboutActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                  )}
                  <span>L'Association</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 text-slate-500 ${
                      aboutDropdownOpen ? 'rotate-180 text-[#0E7C86]' : ''
                    }`}
                  />
                </button>

                {aboutDropdownOpen && (
                  <div
                    role="menu"
                    className="jm-dropdown-in absolute left-0 mt-2.5 w-80 bg-white rounded-3xl shadow-[0_24px_60px_-15px_rgba(18,53,91,0.22)] border border-slate-200/90 overflow-hidden z-50"
                  >
                    <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
                    <div className="p-2.5 space-y-1">
                      <Link
                        to="/a-propos"
                        onClick={() => setAboutDropdownOpen(false)}
                        role="menuitem"
                        className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-slate-50 transition-colors group"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0 group-hover:bg-[#0E7C86] group-hover:text-white transition-colors">
                            <Info className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                              À Propos &amp; Histoire
                            </div>
                            <div className="text-[11px] text-slate-600 leading-snug">
                              Notre mission, genèse associative et équipe
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </Link>

                      <Link
                        to="/programmes"
                        onClick={() => setAboutDropdownOpen(false)}
                        role="menuitem"
                        className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-slate-50 transition-colors group"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#FFB627]/20 text-[#12355B] flex items-center justify-center shrink-0 group-hover:bg-[#FFB627] transition-colors">
                            <GraduationCap className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                              Programmes Scolaires
                            </div>
                            <div className="text-[11px] text-slate-600 leading-snug">
                              Accompagnement Primaire, Collège et Lycée
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </Link>

                      <Link
                        to="/rapport-impact"
                        onClick={() => setAboutDropdownOpen(false)}
                        role="menuitem"
                        className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-slate-50 transition-colors group"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0A6B74] flex items-center justify-center shrink-0 group-hover:bg-[#0A6B74] group-hover:text-white transition-colors">
                            <Award className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                              Rapport d'Impact
                            </div>
                            <div className="text-[11px] text-slate-600 leading-snug">
                              Bilan officiel consolidé et indicateurs clés
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </Link>

                      <div className="my-1.5 border-t border-slate-100"></div>

                      <Link
                        to="/charte-ethique"
                        onClick={() => setAboutDropdownOpen(false)}
                        role="menuitem"
                        className="flex items-center justify-between gap-3 p-2.5 rounded-2xl hover:bg-[#FFF4F1] transition-colors group"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-[#F26B4F]/15 text-[#F26B4F] flex items-center justify-center shrink-0 group-hover:bg-[#F26B4F] group-hover:text-white transition-colors">
                            <ShieldCheck className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#12355B] transition-colors">
                              Charte Éthique &amp; Mineurs
                            </div>
                            <div className="text-[11px] text-slate-600 leading-snug">
                              Cadre déontologique et sauvegarde des élèves
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#F26B4F] opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <Link to="/missions" className={navPillCls(isCurrent('/missions'))}>
                {isCurrent('/missions') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                )}
                <span>Missions</span>
              </Link>

              <Link to="/actualites" className={navPillCls(isCurrent('/actualites'))}>
                {isCurrent('/actualites') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                )}
                <span>Actualités</span>
              </Link>

              <Link to="/transparence" className={navPillCls(isCurrent('/transparence'))}>
                {isCurrent('/transparence') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                )}
                <span>Transparence</span>
              </Link>

              <Link to="/contact" className={navPillCls(isCurrent('/contact'))}>
                {isCurrent('/contact') && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" aria-hidden="true" />
                )}
                <span>Contact</span>
              </Link>
            </div>

            {/* Actions Desktop (Droite) : Don en contour, trouver un mentor en turquoise */}
            <div className="hidden lg:flex items-center gap-2 shrink-0 whitespace-nowrap">
              <Link
                to="/transparence#faire-un-don"
                className="group inline-flex items-center gap-1.5 px-3.5 xl:px-4 py-2 xl:py-2.5 rounded-full border-2 border-[#12355B]/20 hover:border-[#F26B4F] hover:bg-[#FFF4F1] text-[#12355B] font-semibold text-xs transition-all active:scale-[0.98]"
                title="Soutenir l'action bénévole aux Comores"
              >
                <Heart className="w-3.5 h-3.5 text-[#F26B4F] fill-[#F26B4F] transition-transform group-hover:scale-110" />
                <span>Faire un don</span>
              </Link>

              <Link
                to="/demande-soutien"
                className="jm-btn-shine group inline-flex items-center gap-1.5 px-4 xl:px-5 py-2 xl:py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-semibold text-xs shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all"
              >
                <span>Trouver un mentor</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            {/* Mobile Actions Header */}
            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <Link
                to="/transparence#faire-un-don"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border-2 border-[#12355B]/20 hover:border-[#F26B4F] text-[#12355B] text-xs font-bold transition-colors"
              >
                <Heart className="w-3 h-3 text-[#F26B4F] fill-[#F26B4F]" />
                <span>Don</span>
              </Link>

              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-xl text-[#12355B] hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Liseré discret 4 couleurs du logo */}
        <div className="h-[2px] w-full jm-logo-bar opacity-80" aria-hidden="true" />

        {/* ── 3. Mobile Drawer ── */}
        {mobileMenuOpen && (
          <div className="lg:hidden">
            <div
              className="fixed inset-0 top-[106px] bg-[#12355B]/45 backdrop-blur-xs z-40"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />

            <div className="jm-dropdown-in absolute top-full left-0 right-0 bg-white border-b border-slate-200 shadow-2xl px-5 pt-4 pb-8 space-y-4 max-h-[calc(100vh-7rem)] overflow-y-auto z-50 text-[#12355B]">
              {/* Mon compte + Publier */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  to="/publier-mission"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full font-bold text-xs shadow-xs transition-colors ${
                    isCurrent('/publier-mission')
                      ? 'bg-[#0E7C86] text-white'
                      : 'bg-[#0E7C86]/10 border border-[#0E7C86]/25 text-[#0A6B74]'
                  }`}
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Publier mission</span>
                </Link>

                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-[#12355B] text-white font-bold text-xs shadow-xs"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#FFB627]" />
                    <span>
                      {user?.role === 'VOLUNTEER'
                        ? 'Portail Bénévole'
                        : user?.role === 'COORDINATOR'
                        ? 'Coordination'
                        : user?.role === 'PARENT'
                        ? 'Espace Famille'
                        : 'Mon compte'}
                    </span>
                  </Link>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full border border-slate-300 text-[#12355B] font-bold text-xs hover:bg-slate-50 transition-colors"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>Mon compte</span>
                  </Link>
                )}
              </div>

              {/* Navigation principale */}
              <div className="space-y-1 pt-2">
                <div className="text-[11px] font-bold text-[#0E7C86] uppercase tracking-wider px-2 mb-1">
                  Navigation
                </div>

                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent('/') ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'text-[#12355B] hover:bg-slate-100'
                  }`}
                >
                  Accueil
                </Link>

                {/* Accordéon "L'Association" */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2 space-y-1">
                  <button
                    type="button"
                    onClick={() => setMobileAboutOpen(!mobileAboutOpen)}
                    className="w-full flex items-center justify-between px-2 py-1 text-xs font-bold text-[#12355B] cursor-pointer"
                  >
                    <span className="uppercase tracking-wider">L'Association</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                        mobileAboutOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {mobileAboutOpen && (
                    <div className="space-y-0.5 pt-1 pl-1">
                      <Link
                        to="/a-propos"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isCurrent('/a-propos') ? 'text-[#0A6B74] font-bold bg-white shadow-xs' : 'text-[#12355B] hover:bg-white'
                        }`}
                      >
                        <Info className="w-4 h-4 text-[#0E7C86]" />
                        <span>À Propos &amp; Histoire</span>
                      </Link>
                      <Link
                        to="/programmes"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isCurrent('/programmes') ? 'text-[#0A6B74] font-bold bg-white shadow-xs' : 'text-[#12355B] hover:bg-white'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4 text-[#0E7C86]" />
                        <span>Programmes Scolaires</span>
                      </Link>
                      <Link
                        to="/rapport-impact"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isCurrent('/rapport-impact') ? 'text-[#0A6B74] font-bold bg-white shadow-xs' : 'text-[#12355B] hover:bg-white'
                        }`}
                      >
                        <Award className="w-4 h-4 text-[#0A6B74]" />
                        <span>Rapport d'Impact</span>
                      </Link>
                      <Link
                        to="/charte-ethique"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                          isCurrent('/charte-ethique') ? 'text-[#0A6B74] font-bold bg-white shadow-xs' : 'text-[#12355B] hover:bg-white'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4 text-[#F26B4F]" />
                        <span>Charte Éthique &amp; Mineurs</span>
                      </Link>
                    </div>
                  )}
                </div>

                <Link
                  to="/missions"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent('/missions') ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'text-[#12355B] hover:bg-slate-100'
                  }`}
                >
                  <HeartHandshake className="w-4 h-4 text-[#0E7C86]" />
                  <span>Missions de bénévolat</span>
                </Link>

                <Link
                  to="/actualites"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent('/actualites') ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'text-[#12355B] hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-4 h-4 text-slate-600" />
                  <span>Actualités &amp; Bilans</span>
                </Link>

                <Link
                  to="/transparence"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent('/transparence') ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'text-[#12355B] hover:bg-slate-100'
                  }`}
                >
                  <TrendingUp className="w-4 h-4 text-[#0A6B74]" />
                  <span>Transparence &amp; Dons</span>
                </Link>

                <Link
                  to="/contact"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    isCurrent('/contact') ? 'bg-[#0E7C86]/10 text-[#0A6B74] font-bold' : 'text-[#12355B] hover:bg-slate-100'
                  }`}
                >
                  <PhoneCall className="w-4 h-4 text-slate-600" />
                  <span>Contact &amp; Relais locaux</span>
                </Link>

                <div className="pt-2">
                  <Link
                    to="/signalement-protection"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#12355B] bg-[#FFF4F1] border border-[#F26B4F]/40"
                  >
                    <ShieldAlert className="w-4 h-4 text-[#F26B4F] shrink-0" />
                    <span>Protection des mineurs (Signalement)</span>
                  </Link>
                </div>
              </div>

              {/* Section CTAs + Déconnexion */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <Link
                  to="/transparence#faire-un-don"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-full border-2 border-[#12355B]/20 hover:border-[#F26B4F] text-[#12355B] font-semibold text-sm transition-colors"
                >
                  <Heart className="w-4 h-4 text-[#F26B4F] fill-[#F26B4F]" />
                  <span>Faire un don solidaire</span>
                </Link>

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

                {isAuthenticated && (
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLogout();
                    }}
                    className="w-full text-center py-2 text-[#D95338] text-xs font-semibold hover:bg-[#FFF4F1] rounded-lg cursor-pointer transition-colors"
                  >
                    Se déconnecter
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </nav>
    </header>
  );
};
