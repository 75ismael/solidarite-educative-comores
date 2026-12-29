import React from 'react';
import { User } from '../types';
import { Building2, MapPin, ShieldCheck, Globe2 } from 'lucide-react';

interface TerritorialBannerProps {
  user: User | null | undefined;
  className?: string;
}

export const TerritorialBanner: React.FC<TerritorialBannerProps> = ({ user, className = '' }) => {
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

  return (
    <aside
      aria-label="Contexte territorial actif"
      className={`sticky top-[4.65rem] z-20 jm-apple-glass rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs transition-all ${className}`}
    >
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold"
          style={{
            backgroundColor: 'var(--jm-accent)',
            color: 'var(--jm-accent-contrast)',
          }}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{user.role_display || user.role}</span>
        </span>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium jm-apple-badge-cross">
          <Globe2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Île : <strong className="font-semibold">{islandLabel}</strong>
          </span>
        </span>

        <span
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium"
          style={{
            backgroundColor: 'var(--jm-surface)',
            color: 'var(--jm-text)',
            border: '1px solid var(--jm-border)',
          }}
        >
          <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--jm-accent)' }} />
          <span>
            Ville : <strong className="font-semibold">{cityLabel}</strong>
          </span>
        </span>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium ${
            office || scope?.is_national ? 'jm-apple-badge-verified' : 'jm-apple-badge-pending'
          }`}
        >
          <Building2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Bureau : <strong className="font-semibold">{officeLabel}</strong>
          </span>
        </span>
      </div>
    </aside>
  );
};
