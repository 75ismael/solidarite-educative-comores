import React from 'react';
import { Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { ScrollProgressBar, ScrollLogoSpinner } from './Reveal';

export const Layout: React.FC = () => {
  return (
    <div className="relative flex flex-col min-h-screen bg-white text-[#12355B] antialiased">
      <ScrollProgressBar />
      <ScrollLogoSpinner />

      {/* Arrière-plan identitaire : logo JeMentore en filigrane subtil sur l'ensemble du site */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0"
      >
        <img
          src="/logo-icon.png"
          alt=""
          className="absolute -top-24 -left-24 w-[320px] sm:w-[440px] h-auto opacity-[0.045] -rotate-12"
        />
        <img
          src="/logo-icon.png"
          alt=""
          className="jm-watermark-drift absolute top-[36%] -right-24 sm:-right-20 w-[340px] sm:w-[480px] h-auto opacity-[0.05]"
        />
        <img
          src="/logo-icon.png"
          alt=""
          className="absolute -bottom-24 left-[6%] w-[280px] sm:w-[380px] h-auto opacity-[0.04] rotate-12"
        />
      </div>

      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#12355B] focus:text-white focus:font-semibold focus:shadow-lg"
      >
        Aller au contenu principal
      </a>
      <Navbar />
      <main id="contenu-principal" className="flex-1 relative z-10">
        <Outlet />
      </main>
      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
};
