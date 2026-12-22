import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface DashboardNavItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  count?: number | string;
  badge?: string;
  badgeTone?: 'gold' | 'coral' | 'teal';
}

interface DashboardSidebarLayoutProps {
  title?: string;
  subtitle?: string;
  navAriaLabel?: string;
  items: DashboardNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  sidebarFooter?: React.ReactNode;
  children: React.ReactNode;
}

const BADGE_CLASSES: Record<'gold' | 'coral' | 'teal', string> = {
  gold: 'bg-[#FFB627] text-[#12355B]',
  coral: 'bg-[#F26B4F] text-white',
  teal: 'bg-[#0E7C86] text-white',
};

/**
 * Mise en page unifiée des tableaux de bord :
 * grille de tuiles visible en entier sur mobile (aucun bouton masqué)
 * et menu latéral fixe à gauche sur grand écran.
 */
export const DashboardSidebarLayout: React.FC<DashboardSidebarLayoutProps> = ({
  title = 'Navigation',
  subtitle,
  navAriaLabel = 'Menu du tableau de bord',
  items,
  activeId,
  onSelect,
  sidebarFooter,
  children,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 lg:gap-7 items-start">
      <aside className="lg:col-span-3 lg:sticky lg:top-24 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="px-3.5 sm:px-4 py-3 sm:py-3.5 bg-[#FAF9F6] border-b border-slate-100 flex items-center justify-between gap-2 lg:block">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
              {title}
            </p>
            {subtitle && (
              <p className="text-xs text-slate-600 font-medium mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <span className="lg:hidden text-[11px] font-semibold text-slate-500 shrink-0">
            {items.length} rubriques
          </span>
        </div>

        <nav
          aria-label={navAriaLabel}
          className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-2 lg:gap-1.5 p-2.5"
        >
          {items.map((item, idx) => {
            const active = activeId === item.id;
            const badgeClass = BADGE_CLASSES[item.badgeTone || 'gold'];
            const spanFullOnMobile =
              items.length % 2 === 1 && idx === items.length - 1
                ? 'col-span-2 sm:col-span-1'
                : '';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`group w-full flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-2.5 p-2.5 sm:p-3 rounded-xl text-left transition-all cursor-pointer border ${spanFullOnMobile} ${
                  active
                    ? 'bg-[#12355B] border-[#12355B] text-white shadow-xs'
                    : 'bg-slate-50/60 lg:bg-transparent border-slate-200/70 lg:border-transparent text-slate-700 hover:bg-slate-100/80 lg:hover:bg-slate-50 hover:text-[#12355B]'
                }`}
              >
                <div className="flex items-start lg:items-center justify-between lg:justify-start gap-2 lg:gap-2.5 w-full lg:w-auto min-w-0">
                  <span
                    className={`w-7 h-7 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-white/15 text-[#FFB627]'
                        : 'bg-white lg:bg-slate-100 text-slate-500 border border-slate-200/70 lg:border-transparent group-hover:bg-[#EAF7F8] group-hover:text-[#0E7C86]'
                    }`}
                  >
                    {item.icon}
                  </span>

                  {/* Compteurs/badges affichés en haut à droite de la tuile sur mobile */}
                  <div className="flex lg:hidden items-center gap-1 shrink-0">
                    {item.count !== undefined && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-[#12355B] border border-slate-200'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                    {item.badge && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${badgeClass}`}>
                        {item.badge}
                      </span>
                    )}
                  </div>

                  <div className="hidden lg:block min-w-0">
                    <span
                      className={`block text-sm font-bold leading-tight ${
                        active ? 'text-white' : 'text-[#12355B]'
                      }`}
                    >
                      {item.label}
                    </span>
                    {item.description && (
                      <span
                        className={`block text-[11px] mt-0.5 leading-snug ${
                          active ? 'text-slate-200' : 'text-slate-500'
                        }`}
                      >
                        {item.description}
                      </span>
                    )}
                  </div>
                </div>

                {/* Titre lisible complet sur mobile (jamais coupé) */}
                <span
                  className={`lg:hidden block text-xs font-bold leading-snug ${
                    active ? 'text-white' : 'text-[#12355B]'
                  }`}
                >
                  {item.label}
                </span>

                {/* Compteurs/badges et chevron sur desktop */}
                <div className="hidden lg:flex items-center gap-1.5 shrink-0">
                  {item.count !== undefined && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-[#12355B]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                  {item.badge && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeClass}`}>
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${
                      active
                        ? 'text-[#FFB627] translate-x-0.5'
                        : 'text-slate-300 group-hover:text-slate-500'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </nav>

        {sidebarFooter && (
          <div className="hidden lg:block px-3.5 py-3.5 border-t border-slate-100 bg-[#FAF9F6]">
            {sidebarFooter}
          </div>
        )}
      </aside>

      <div className="lg:col-span-9 min-w-0 space-y-5 sm:space-y-6">{children}</div>
    </div>
  );
};
