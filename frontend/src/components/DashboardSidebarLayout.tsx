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
 * barre horizontale scrollable sur mobile et menu latéral fixe à gauche sur grand écran.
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
      <aside className="lg:col-span-3 lg:sticky lg:top-24 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
        <div className="hidden lg:block px-4 py-3.5 bg-[#FAF9F6] border-b border-slate-100">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0A6B74]">
            {title}
          </p>
          {subtitle && (
            <p className="text-xs text-slate-600 font-medium mt-0.5 truncate">{subtitle}</p>
          )}
        </div>

        <nav
          aria-label={navAriaLabel}
          className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible no-scrollbar p-2 lg:p-2.5"
        >
          {items.map((item) => {
            const active = activeId === item.id;
            const badgeClass = BADGE_CLASSES[item.badgeTone || 'gold'];

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`group shrink-0 lg:w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 lg:py-3 rounded-xl text-left transition-all cursor-pointer whitespace-nowrap lg:whitespace-normal ${
                  active
                    ? 'bg-[#12355B] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-[#12355B]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-white/15 text-[#FFB627]'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-[#EAF7F8] group-hover:text-[#0E7C86]'
                    }`}
                  >
                    {item.icon}
                  </span>

                  <div className="min-w-0">
                    <span
                      className={`block text-xs sm:text-sm font-bold leading-tight ${
                        active ? 'text-white' : 'text-[#12355B]'
                      }`}
                    >
                      {item.label}
                    </span>
                    {item.description && (
                      <span
                        className={`hidden lg:block text-[11px] mt-0.5 leading-snug ${
                          active ? 'text-slate-200' : 'text-slate-500'
                        }`}
                      >
                        {item.description}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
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
                    className={`hidden lg:block w-3.5 h-3.5 transition-transform ${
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
