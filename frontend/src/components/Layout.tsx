import React, { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { ScrollProgressBar, ScrollLogoSpinner } from './Reveal';
import { AnnouncementPopup } from './AnnouncementPopup';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

const MAINTENANCE_EXEMPT_PREFIXES = [
  '/maintenance',
  '/login',
  '/mot-de-passe-oublie',
  '/reinitialiser-mot-de-passe',
  '/confirmer-inscription',
  '/dashboard',
  '/admin-control',
  '/coordination',
  '/signalement-protection',
];

const FULL_BLEED_HERO_ROUTES = [
  '/',
  '/a-propos',
  '/programmes',
  '/faire-un-don',
  '/devenir-benevole',
  '/configurer-profil',
  '/publier-mission',
  '/charte-ethique',
  '/signalement-protection',
  '/missions',
  '/actualites',
  '/contact',
  '/demande-soutien',
];

export const Layout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoading } = useAuth();
  const isStrictLightRoute =
    location.pathname.startsWith('/coordination') ||
    (location.pathname.startsWith('/dashboard') && user?.role === 'VOLUNTEER');
  const hasFullBleedHero =
    FULL_BLEED_HERO_ROUTES.includes(location.pathname) ||
    location.pathname.startsWith('/missions/');

  useEffect(() => {
    if (isLoading) return;
    const isExempt = MAINTENANCE_EXEMPT_PREFIXES.some((prefix) =>
      location.pathname.startsWith(prefix)
    );
    if (isExempt) return;

    const isPrivileged =
      Boolean(user) &&
      (user?.role === 'ADMIN' ||
        user?.role === 'TECH' ||
        Boolean(user?.is_staff) ||
        Boolean(user?.is_superuser));
    if (isPrivileged) return;

    let cancelled = false;
    const checkMaintenance = () => {
      apiClient
        .get(`/cms/status/?_=${Date.now()}`)
        .then((res) => {
          if (!cancelled && res.data?.maintenance_mode) {
            navigate('/maintenance', { replace: true });
          }
        })
        .catch(() => {
          // Ignorer si hors ligne
        });
    };

    checkMaintenance();
    const timer = window.setInterval(checkMaintenance, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [location.pathname, user, isLoading, navigate]);

  return (
    <div
      className={`${
        isStrictLightRoute ? 'jm-coord-light bg-white text-[#111827]' : 'jm-apple-canvas'
      } relative flex flex-col min-h-screen w-full max-w-full antialiased overflow-x-hidden [overflow-x:clip]`}
    >
      <ScrollProgressBar />
      <ScrollLogoSpinner />

      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#12355B] focus:text-white focus:font-semibold focus:shadow-lg"
      >
        Aller au contenu principal
      </a>
      <Navbar />
      <AnnouncementPopup />
      <main
        id="contenu-principal"
        className={`flex-1 w-full min-w-0 max-w-full relative z-10 ${hasFullBleedHero ? '' : 'pt-[74px]'}`}
      >
        <Outlet />
      </main>
      <div className="relative z-10 w-full min-w-0 max-w-full">
        <Footer />
      </div>
    </div>
  );
};
