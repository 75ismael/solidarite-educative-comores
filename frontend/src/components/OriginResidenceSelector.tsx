import React, { useEffect, useMemo, useState } from 'react';
import { apiClient, extractResults } from '../api/client';
import { CityEntity, IslandEntity } from '../types';
import { CheckCircle2, Clock, Globe2, MapPin } from 'lucide-react';

interface OriginSelectorProps {
  originCityId: number | null;
  onChangeOriginCity: (cityId: number | null, cityObj?: CityEntity | null) => void;
  originVerified?: boolean;
  disabled?: boolean;
  label?: string;
  required?: boolean;
  changeRequestAction?: React.ReactNode;
  hideStatusBadge?: boolean;
  helperText?: string;
}

const FALLBACK_ISLANDS: IslandEntity[] = [
  { id: 1, code: 'NGAZIDJA', name: 'Ngazidja (Grande Comore)', is_active: true },
  { id: 2, code: 'NDZUWANI', name: 'Ndzuwani (Anjouan)', is_active: true },
  { id: 3, code: 'MWALI', name: 'Mwali (Mohéli)', is_active: true },
];

export const OriginCitySelector: React.FC<OriginSelectorProps> = ({
  originCityId,
  onChangeOriginCity,
  originVerified = false,
  disabled = false,
  label = "Ville d'origine (Comores)",
  required = false,
  changeRequestAction,
  hideStatusBadge = false,
  helperText = 'Rattachement territorial officiel, distinct de la résidence actuelle.',
}) => {
  const [islands, setIslands] = useState<IslandEntity[]>(FALLBACK_ISLANDS);
  const [cities, setCities] = useState<CityEntity[]>([]);
  const [selectedIslandCode, setSelectedIslandCode] = useState<string>('NGAZIDJA');

  useEffect(() => {
    Promise.all([
      apiClient.get<IslandEntity[]>('/territories/islands/').catch(() => null),
      apiClient.get<CityEntity[]>('/territories/cities/').catch(() => null),
    ]).then(([islRes, cityRes]) => {
      if (islRes?.data) {
        const list = extractResults<IslandEntity>(islRes.data);
        if (list.length > 0) setIslands(list);
      }
      if (cityRes?.data) {
        const list = extractResults<CityEntity>(cityRes.data);
        setCities(list);
        if (originCityId) {
          const found = list.find((c) => c.id === originCityId);
          if (found) setSelectedIslandCode(found.island_code);
        }
      }
    });
  }, [originCityId]);

  const filteredCities = useMemo(
    () => cities.filter((c) => c.island_code === selectedIslandCode),
    [cities, selectedIslandCode]
  );

  const isLocked = disabled || originVerified;

  return (
    <div
      className="rounded-2xl p-4 sm:p-5 space-y-3.5 transition-colors"
      style={{
        backgroundColor: 'var(--jm-surface-subtle)',
        border: '1px solid var(--jm-border)',
        color: 'var(--jm-text)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--jm-border)' }}>
        <div className="space-y-0.5">
          <span className="text-xs sm:text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--jm-text)' }}>
            <Globe2 className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
            <span>
              {label} {required ? '*' : ''}
            </span>
          </span>
          <p className="text-[11px] jm-apple-muted">
            {helperText}
          </p>
        </div>

        {!hideStatusBadge &&
          (originVerified ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Validée
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
              <Clock className="w-3.5 h-3.5" />
              À valider
            </span>
          ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label
            htmlFor="origin-island-select"
            className="block text-[11px] font-semibold mb-1.5 jm-apple-muted"
          >
            Île d&apos;origine
          </label>
          <select
            id="origin-island-select"
            disabled={isLocked}
            value={selectedIslandCode}
            onChange={(e) => {
              setSelectedIslandCode(e.target.value);
              onChangeOriginCity(null, null);
            }}
            className="w-full jm-apple-input px-3.5 py-2.5 text-xs sm:text-sm"
          >
            {islands.map((isl) => (
              <option key={isl.code} value={isl.code}>
                {isl.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="origin-city-select"
            className="block text-[11px] font-semibold mb-1.5 jm-apple-muted"
          >
            Ville d&apos;origine
          </label>
          <div className="relative">
            <MapPin
              className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--jm-text-muted)' }}
            />
            <select
              id="origin-city-select"
              disabled={isLocked}
              value={originCityId ?? ''}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : null;
                const cityObj = cities.find((c) => c.id === val) || null;
                onChangeOriginCity(val, cityObj);
              }}
              className="w-full jm-apple-input pl-9 pr-3.5 py-2.5 text-xs sm:text-sm"
            >
              <option value="">Sélectionner une ville d&apos;origine...</option>
              {filteredCities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {originVerified && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[rgba(0,0,0,0.06)] text-xs text-[#4B5563]">
          <span>Rattachement territorial verrouillé après validation.</span>
          {changeRequestAction || (
            <a
              href="/contact?objet=rattachement"
              className="font-semibold text-[#0A6B74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] rounded"
            >
              Demander un changement de rattachement
            </a>
          )}
        </div>
      )}
    </div>
  );
};
