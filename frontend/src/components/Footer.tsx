import React from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from './Reveal';
import { SocialLinks } from './SocialLinks';
import { APP_VERSION } from '../version';
import {
  ShieldCheck,
  ShieldAlert,
  Heart,
  MapPin,
  TrendingUp,
  ChevronRight,
  ArrowUpRight,
} from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0F2C4D] text-slate-200 mt-16 relative overflow-hidden">
      {/* Liseré supérieur aux 4 couleurs du logo */}
      <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />

      {/* Halos atmosphériques doux + logo blanc en filigrane */}
      <div
        className="pointer-events-none select-none absolute -top-24 left-1/4 w-96 h-64 rounded-full bg-[#0E7C86]/15 blur-3xl"
        aria-hidden="true"
      />
      <img
        src="/logo-icon.png"
        alt=""
        aria-hidden="true"
        className="jm-watermark-drift pointer-events-none select-none absolute -right-14 -bottom-14 w-72 sm:w-80 h-auto brightness-0 invert opacity-[0.07]"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-8 relative z-10">
        {/* Grille principale 12 colonnes */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-white/15">
          {/* Col 1 : Identité & Ancrage */}
          <div className="lg:col-span-4 space-y-5">
            <Reveal variant="up" delay={0}>
            <Link
              to="/"
              className="inline-flex items-center gap-3.5 group focus-visible:ring-2 focus-visible:ring-[#FFB627] rounded-2xl"
            >
              <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shadow-lg flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/logo-icon.png"
                  alt="JeMentore"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="font-display text-xl font-bold text-white tracking-tight leading-tight">
                  JeMentore
                </div>
                <div className="text-xs font-semibold text-[#FFB627] tracking-wide mt-0.5">
                  Apprendre &bull; Évoluer &bull; Réussir
                </div>
              </div>
            </Link>

            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-sm">
              Plateforme associative de soutien scolaire et mentorat bénévole pour les élèves, coordonnée entre la France et les Comores.
            </p>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.07] border border-white/15 text-xs font-medium text-white">
              <MapPin className="w-3.5 h-3.5 text-[#FFB627] shrink-0" />
              <span>Zone pilote : Ngazidja (Grande Comore)</span>
            </div>

            <SocialLinks variant="dark" className="pt-2" />
            </Reveal>
          </div>

          {/* Col 2 : Plateforme */}
          <div className="lg:col-span-2 space-y-4">
            <Reveal variant="up" delay={70}>
            <h4 className="font-display text-xs font-bold text-white uppercase tracking-widest flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#0E7C86]" aria-hidden="true" />
              Plateforme
            </h4>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200/90">
              {[
                { to: '/', label: 'Accueil' },
                { to: '/a-propos', label: 'Notre Mission & Vision' },
                { to: '/programmes', label: 'Programmes Scolaires' },
                { to: '/missions', label: 'Appels à bénévoles' },
                { to: '/actualites', label: 'Actualités & Conseils' },
                { to: '/contact', label: 'Contact & Relais locaux' },
              ].map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1.5 hover:text-[#FFB627] transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-[#0E7C86] group-hover:text-[#FFB627] group-hover:translate-x-0.5 transition-all shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
            </Reveal>
          </div>

          {/* Col 3 : Protection des mineurs */}
          <div className="lg:col-span-3 space-y-4">
            <Reveal variant="up" delay={140}>
            <h4 className="font-display text-xs font-bold text-white uppercase tracking-widest flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#F26B4F]" aria-hidden="true" />
              Protection des mineurs
            </h4>

            <div className="rounded-2xl bg-white/[0.06] border border-white/[0.12] p-4 sm:p-5 space-y-3.5 backdrop-blur-xs">
              <Link
                to="/charte-ethique"
                className="group flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-white hover:text-[#FFB627] transition-colors"
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#FFB627]" />
                  <span>Charte éthique officielle</span>
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#FFB627] transition-colors shrink-0" />
              </Link>

              <p className="text-xs text-slate-200/85 leading-relaxed">
                Dossiers anonymisés, vérification manuelle des bénévoles et consentement parental obligatoire.
              </p>

              <Link
                to="/signalement-protection"
                className="inline-flex items-center justify-center gap-1.5 w-full text-center text-xs font-semibold text-white bg-[#F26B4F]/20 border border-[#F26B4F]/60 px-3.5 py-2.5 rounded-full hover:bg-[#F26B4F] hover:text-[#12355B] transition-all"
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Canal confidentiel de signalement</span>
              </Link>
            </div>
            </Reveal>
          </div>

          {/* Col 4 : Transparence & Impact */}
          <div className="lg:col-span-3 space-y-4">
            <Reveal variant="up" delay={210}>
            <h4 className="font-display text-xs font-bold text-white uppercase tracking-widest flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FFB627]" aria-hidden="true" />
              Transparence &amp; Impact
            </h4>

            <div className="rounded-2xl bg-white/[0.06] border border-white/[0.12] p-4 sm:p-5 space-y-4 backdrop-blur-xs">
              <p className="text-xs text-slate-200/85 leading-relaxed">
                Chaque euro et franc comorien collecté est affecté directement aux outils pédagogiques et à la connectivité.
              </p>

              <div className="space-y-2.5 text-xs">
                <Link
                  to="/transparence"
                  className="group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-white font-semibold transition-all"
                >
                  <span className="flex items-center gap-2">
                    <Heart className="w-3.5 h-3.5 text-[#F26B4F] fill-[#F26B4F]" />
                    <span>Comptes publics &amp; Dons</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:translate-x-0.5 transition-transform" />
                </Link>

                <Link
                  to="/rapport-impact"
                  className="group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-white font-semibold transition-all"
                >
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-3.5 h-3.5 text-[#FFB627]" />
                    <span>Rapport d'impact consolidé</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
            </Reveal>
          </div>
        </div>

        {/* Barre inférieure : Copyright + Signature 4 couleurs du logo */}
        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-300">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} <strong className="text-white font-semibold">JeMentore</strong> (jementore.fr). Plateforme associative d'accompagnement scolaire solidaire. <span className="font-mono text-slate-400">• {APP_VERSION}</span>
          </p>

          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-3.5 h-1.5 rounded-full bg-white/40" />
            <span className="w-3.5 h-1.5 rounded-full bg-[#0E7C86]" />
            <span className="w-3.5 h-1.5 rounded-full bg-[#FFB627]" />
            <span className="w-3.5 h-1.5 rounded-full bg-[#F26B4F]" />
          </div>
        </div>
      </div>
    </footer>
  );
};
