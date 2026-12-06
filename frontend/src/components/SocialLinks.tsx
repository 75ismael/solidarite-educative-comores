import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';

export interface SocialLinksConfig {
  facebook?: string;
  youtube?: string;
  instagram?: string;
}

interface SocialLinksProps {
  variant?: 'dark' | 'light';
  className?: string;
}

const FacebookIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4v2.2H8v3h2.5V21h3z" />
  </svg>
);

const YoutubeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9A28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.4 28.4 0 0 0 22 12a28.4 28.4 0 0 0-.4-4.8zM10 15.2V8.8L15.6 12 10 15.2z" />
  </svg>
);

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const NETWORKS = [
  {
    key: 'facebook' as const,
    label: 'Facebook',
    Icon: FacebookIcon,
    accentDark: 'hover:bg-[#1877F2]/25 hover:border-[#1877F2]/60 text-[#93C5FD]',
    accentLight: 'text-[#1877F2] bg-[#1877F2]/10',
  },
  {
    key: 'youtube' as const,
    label: 'YouTube',
    Icon: YoutubeIcon,
    accentDark: 'hover:bg-[#FF0000]/25 hover:border-[#FF0000]/60 text-[#FCA5A5]',
    accentLight: 'text-[#DC2626] bg-[#DC2626]/10',
  },
  {
    key: 'instagram' as const,
    label: 'Instagram',
    Icon: InstagramIcon,
    accentDark: 'hover:bg-[#E1306C]/25 hover:border-[#E1306C]/60 text-[#F9A8D4]',
    accentLight: 'text-[#DB2777] bg-[#DB2777]/10',
  },
];

export const SocialLinks: React.FC<SocialLinksProps> = ({ variant = 'dark', className = '' }) => {
  const [links, setLinks] = useState<SocialLinksConfig>({});

  useEffect(() => {
    fetch('/site-images.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg?.social_links) {
          setLinks(cfg.social_links);
        }
      })
      .catch(() => {});
  }, []);

  const isDark = variant === 'dark';

  return (
    <div className={`space-y-2.5 ${className}`}>
      <p
        className={`text-[11px] font-bold uppercase tracking-wider ${
          isDark ? 'text-slate-300' : 'text-[#12355B]'
        }`}
      >
        Nous rejoindre sur les réseaux sociaux
      </p>

      <div className="flex flex-wrap gap-2">
        {NETWORKS.map(({ key, label, Icon, accentDark, accentLight }) => {
          const url = (links[key] || '').trim();
          const hasUrl = Boolean(url);

          if (hasUrl) {
            return (
              <a
                key={key}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className={
                  isDark
                    ? `inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.08] border border-white/15 text-xs font-semibold text-white transition-all hover:-translate-y-0.5 ${accentDark}`
                    : 'inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#F7FAFC] hover:bg-white border border-slate-200 hover:border-[#0E7C86] text-xs font-semibold text-[#12355B] shadow-2xs transition-all hover:-translate-y-0.5'
                }
              >
                <span
                  className={
                    isDark
                      ? 'shrink-0'
                      : `w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${accentLight}`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
                <span>{label}</span>
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
            );
          }

          return (
            <span
              key={key}
              className={
                isDark
                  ? 'inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.06] border border-white/10 text-xs font-medium text-slate-200'
                  : 'inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#F7FAFC] border border-slate-200 text-xs font-medium text-[#12355B]'
              }
            >
              <span
                className={
                  isDark
                    ? `shrink-0 ${accentDark.split(' ').pop()}`
                    : `w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${accentLight}`
                }
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span>{label} : À définir</span>
            </span>
          );
        })}
      </div>
    </div>
  );
};
