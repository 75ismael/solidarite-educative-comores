import React from 'react';
import { User } from '../types';
import { Building2, MapPin, ShieldCheck, Globe2 } from 'lucide-react';

interface TerritorialBannerProps {
  user: User | null | undefined;
  className?: string;
  variant?: 'default' | 'compact-light';
}

export const TerritorialBanner: React.FC<TerritorialBannerProps> = ({
  user,
  className = '',
  variant = 'default',
}) => {
  if (!user) return null;

  const scope = user.territorial_scope;
  const office = scope?.primary_office;
  const islandLabel =
    office?.island_name ||
    user.origin_island_name ||
    user.island_display ||
    'Comores';
  const cityLabel =
    office?.city_name ||
    user.origin_city_name ||
    user.city ||
    'Non précisée';
  const officeLabel = office
    ? `${office.name} (${office.code})`
    : scope?.is_national
      ? 'Administration nationale'
      : 'Rattachement national / en attente';

  if (variant === 'compact-light') {
    return (
      <div
        role="region"
        aria-label="Contexte territorial actif"
        className={`flex flex-wrap items-center gap-1.5 text-[11px] ${className}`}
      >
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold bg-[#F5F5F7] text-[#111827] border border-[#E5E7EB]">
          <ShieldCheck className="w-3 h-3 text-[#0A6B74] shrink-0" />
          <span>{user.role_display || user.role}</span>
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE]">
          <Globe2 className="w-3 h-3 shrink-0" />
          <span>{islandLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium bg-white text-[#111827] border border-[#E5E7EB]">
          <MapPin className="w-3 h-3 text-[#0A6B74] shrink-0" />
          <span>{cityLabel}</span>
        </span>
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium ${
            office || scope?.is_national
              ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
              : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
          }`}
        >
          <Building2 className="w-3 h-3 shrink-0" />
          <span>{officeLabel}</span>
        </span>
      </div>
    );
  }

  return (
    <aside
      aria-label="Contexte territorial actif"
      className={`lg:sticky lg:top-[5.25rem] lg:z-20 jm-apple-glass rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs transition-all ${className}`}
    >
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5">
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 rounded-full font-semibold"
          style={{
            backgroundColor: 'var(--jm-accent)',
            color: 'var(--jm-accent-contrast)',
          }}
        >
          <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>{user.role_display || user.role}</span>
        </span>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 rounded-full font-medium jm-apple-badge-cross">
          <Globe2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>
            Île : <strong className="font-semibold">{islandLabel}</strong>
          </span>
        </span>

        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 rounded-full font-medium"
          style={{
            backgroundColor: 'var(--jm-surface)',
            color: 'var(--jm-text)',
            border: '1px solid var(--jm-border)',
          }}
        >
          <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" style={{ color: 'var(--jm-accent)' }} />
          <span>
            Ville : <strong className="font-semibold">{cityLabel}</strong>
          </span>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 rounded-full font-medium ${
            office || scope?.is_national ? 'jm-apple-badge-verified' : 'jm-apple-badge-pending'
          }`}
        >
          <Building2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>
            Bureau : <strong className="font-semibold">{officeLabel}</strong>
          </span>
        </span>
      </div>
    </aside>
  );
};
