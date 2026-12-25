import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUp,
  ArrowUpRight,
  Heart,
  HeartHandshake,
  Mail,
  MapPin,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { APP_VERSION } from '../version';
import { BrandLogo } from './BrandLogo';
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  YoutubeIcon,
} from './SocialLinks';

interface FooterSocialUrls {
  facebook_url?: string;
  instagram_url?: string;
  tiktok_url?: string;
  youtube_url?: string;
}

const ASSOCIATION_LINKS = [
  { to: '/', label: 'Accueil' },
  { to: '/a-propos', label: 'À propos & gouvernance' },
  { to: '/programmes', label: 'Programmes scolaires' },
  { to: '/actualites', label: 'Actualités & bilans' },
  { to: '/contact', label: 'Contact & relais locaux' },
];

const ACTION_LINKS = [
  { to: '/missions', label: 'Trouver une mission' },
  { to: '/devenir-benevole', label: 'Devenir mentor bénévole' },
  { to: '/publier-mission', label: 'Publier une mission' },
  { to: '/demande-soutien', label: 'Inscrire un élève' },
];

const TRUST_LINKS = [
  { to: '/charte-ethique', label: 'Charte éthique & mineurs' },
  { to: '/faire-un-don', label: 'Soutenir les élèves (Don)' },
  { to: '/rapport-impact', label: "Rapport d'impact consolidé" },
];

export const Footer: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [socialUrls, setSocialUrls] = useState<FooterSocialUrls>({});

  useEffect(() => {
    let active = true;
    apiClient
      .get('/cms/settings/')
      .then((res) => {
        if (!active || !res.data) return;
        setSocialUrls({
          facebook_url: res.data.facebook_url || '',
          instagram_url: res.data.instagram_url || '',
          tiktok_url: res.data.tiktok_url || '',
          youtube_url: res.data.youtube_url || '',
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const socialItems = [
    { key: 'facebook', label: 'Facebook', url: socialUrls.facebook_url, Icon: FacebookIcon },
    { key: 'instagram', label: 'Instagram', url: socialUrls.instagram_url, Icon: InstagramIcon },
    { key: 'tiktok', label: 'TikTok', url: socialUrls.tiktok_url, Icon: TikTokIcon },
    { key: 'youtube', label: 'YouTube', url: socialUrls.youtube_url, Icon: YoutubeIcon },
  ];

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#0C2340] text-slate-300 mt-16 border-t border-white/10">
      {/* Bandeau supérieur sobre d'engagement */}
      <div className="border-b border-white/10 bg-[#102D52]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
              Agir pour la réussite scolaire aux Comores et avec la diaspora
            </p>
            <p className="text-xs sm:text-sm text-slate-300">
              Mentorat gratuit pour les familles, encadré par une charte stricte de protection des mineurs.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
            <Link
              to="/devenir-benevole"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs sm:text-sm transition-colors"
            >
              <HeartHandshake className="w-4 h-4" />
              <span>Devenir mentor</span>
            </Link>
            <Link
              to="/faire-un-don"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-full border border-white/25 hover:border-white hover:bg-white/10 text-white font-semibold text-xs sm:text-sm transition-colors"
            >
              <Heart className="w-3.5 h-3.5 text-[#F26B4F] fill-[#F26B4F]" />
              <span>Faire un don</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Corps principal du footer */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-8 pb-10 sm:pb-12 border-b border-white/10">
          {/* Colonne 1 : Identité, ancrage territorial & réseaux */}
          <div className="sm:col-span-2 lg:col-span-4 space-y-5">
            <Link
              to="/"
              className="inline-flex items-center focus-visible:ring-2 focus-visible:ring-[#FFB627] rounded-xl"
            >
              <BrandLogo variant="dark" className="h-10 sm:h-11 w-auto object-contain" />
            </Link>

            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Association d&apos;accompagnement scolaire solidaire reliant élèves du primaire au lycée et mentors bénévoles qualifiés.
            </p>

            <address className="not-italic space-y-2 text-xs text-slate-300">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#FFB627] shrink-0 mt-0.5" />
                <span>Moroni, Ngazidja (zone pilote) &bull; Bureau &amp; coordination (Comores &amp; Diaspora)</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#5EEAD4] shrink-0" />
                <Link
                  to="/contact"
                  className="hover:text-white underline underline-offset-4 decoration-white/30 hover:decoration-white transition-colors"
                >
                  Contacter l&apos;équipe ou un relais local
                </Link>
              </div>
            </address>

            <div className="flex items-center gap-2 pt-1" aria-label="Réseaux sociaux">
              {socialItems.map(({ key, label, url, Icon }) => {
                const href = (url || '').trim();
                const cls =
                  'w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-slate-200 hover:text-white flex items-center justify-center transition-colors';
                return href ? (
                  <a
                    key={key}
                    href={href}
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
                    aria-label={`${label} — nous contacter`}
                    title={label}
                    className={cls}
                  >
                    <Icon className="w-4 h-4" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Colonne 2 : L'Association */}
          <nav aria-label="Navigation association" className="lg:col-span-2 space-y-3.5">
            <h3 className="font-display text-xs font-bold text-white uppercase tracking-[0.14em]">
              L&apos;Association
            </h3>
            <ul className="space-y-2.5 text-sm">
              {ASSOCIATION_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Colonne 3 : Agir avec nous */}
          <nav aria-label="Agir avec JeMentore" className="lg:col-span-3 space-y-3.5">
            <h3 className="font-display text-xs font-bold text-white uppercase tracking-[0.14em]">
              Agir avec nous
            </h3>
            <ul className="space-y-2.5 text-sm">
              {ACTION_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to={isAuthenticated ? '/dashboard' : '/login'}
                  className="inline-flex items-center gap-1 text-[#FFB627] hover:text-white font-semibold transition-colors"
                >
                  <span>{isAuthenticated ? 'Accéder à mon espace' : 'Connexion membre'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </li>
            </ul>
          </nav>

          {/* Colonne 4 : Éthique & Protection */}
          <nav aria-label="Éthique et protection" className="lg:col-span-3 space-y-3.5">
            <h3 className="font-display text-xs font-bold text-white uppercase tracking-[0.14em]">
              Éthique &amp; Protection
            </h3>
            <ul className="space-y-2.5 text-sm">
              {TRUST_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-slate-300 hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            <div className="pt-2 space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <ShieldCheck className="w-4 h-4 text-[#5EEAD4] shrink-0" />
                <span>Dossiers élèves anonymisés &amp; consentement parental</span>
              </div>

              <Link
                to="/signalement-protection"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#F26B4F]/15 hover:bg-[#F26B4F]/25 border border-[#F26B4F]/40 text-xs font-semibold text-white transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-[#F26B4F] shrink-0" />
                <span>Signalement protection mineurs</span>
              </Link>
            </div>
          </nav>
        </div>

        {/* Barre légale inférieure */}
        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} <strong className="text-slate-200 font-semibold">JeMentore</strong> — Solidarité Éducative Comores (jementore.fr) &bull;{' '}
            <span className="font-mono text-slate-400">{APP_VERSION}</span>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/charte-ethique" className="hover:text-white transition-colors">
              Charte éthique
            </Link>
            <Link to="/faire-un-don" className="hover:text-white transition-colors">
              Soutenir l&apos;action
            </Link>
            <Link to="/contact" className="hover:text-white transition-colors">
              Contact
            </Link>
            <button
              type="button"
              onClick={handleScrollTop}
              aria-label="Revenir en haut de la page"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-white/15 hover:border-white/35 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowUp className="w-3 h-3" />
              <span>Haut</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
