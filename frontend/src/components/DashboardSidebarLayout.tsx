import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, PanelLeftClose, PanelLeftOpen } from 'lucide-react';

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
 * conteneur flex pleine largeur avec menu latéral repliable (shrink-0)
 * et zone principale fluide (flex-1 min-w-0) pour éviter tout débordement des tableaux.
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
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(true);

  return (
    <div className="flex flex-col lg:flex-row min-h-screen w-full gap-4 sm:gap-5 lg:gap-6 items-start">
      <aside
        className={`w-full shrink-0 lg:sticky lg:top-24 bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden transition-[width] duration-200 ${
          collapsed ? 'lg:w-16' : 'lg:w-64'
        }`}
      >
        <div
          className={`px-3.5 py-3 bg-[#FAF9F6] border-b border-slate-100 flex items-center gap-2 ${
            collapsed ? 'lg:justify-center lg:px-2' : 'justify-between'
          }`}
        >
          <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#0A6B74] truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-xs text-slate-600 font-medium mt-0.5 truncate">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Masquer le menu mobile' : 'Afficher le menu mobile'}
              className="lg:hidden inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#12355B] cursor-pointer"
            >
              <span>{items.length} rubriques</span>
              {mobileOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Déplier le menu latéral' : 'Replier le menu latéral'}
              title={collapsed ? 'Déplier le menu' : 'Replier le menu'}
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-[#12355B] transition-colors cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <nav
          aria-label={navAriaLabel}
          className={`${
            mobileOpen ? 'grid' : 'hidden lg:flex'
          } grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-2 lg:gap-1.5 ${
            collapsed ? 'p-2.5 lg:p-2' : 'p-2.5'
          }`}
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
                aria-label={collapsed ? item.label : undefined}
                title={collapsed ? item.label : undefined}
                className={`group w-full flex flex-col lg:flex-row lg:items-center gap-1.5 rounded-xl text-left transition-all cursor-pointer border ${spanFullOnMobile} ${
                  collapsed
                    ? 'p-2.5 sm:p-3 lg:p-2 lg:justify-center'
                    : 'p-2.5 sm:p-3 lg:justify-between lg:gap-2.5'
                } ${
                  active
                    ? 'bg-[#12355B] border-[#12355B] text-white shadow-xs'
                    : 'bg-slate-50/60 lg:bg-transparent border-slate-200/70 lg:border-transparent text-slate-700 hover:bg-slate-100/80 lg:hover:bg-slate-50 hover:text-[#12355B]'
                }`}
              >
                <div
                  className={`flex items-start lg:items-center gap-2 w-full min-w-0 ${
                    collapsed ? 'justify-between lg:justify-center lg:w-auto' : 'justify-between lg:justify-start lg:gap-2.5 lg:w-auto'
                  }`}
                >
                  <span
                    className={`relative w-7 h-7 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-white/15 text-[#FFB627]'
                        : 'bg-white lg:bg-slate-100 text-slate-500 border border-slate-200/70 lg:border-transparent group-hover:bg-[#EAF7F8] group-hover:text-[#0E7C86]'
                    }`}
                  >
                    {item.icon}
                    {collapsed && (item.badge || (item.count !== undefined && Number(item.count) > 0)) && (
                      <span
                        aria-hidden="true"
                        className="hidden lg:block absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#F26B4F] ring-2 ring-white"
                      />
                    )}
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

                  <div className={collapsed ? 'hidden' : 'hidden lg:block min-w-0'}>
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
                <div className={collapsed ? 'hidden' : 'hidden lg:flex items-center gap-1.5 shrink-0'}>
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

        {sidebarFooter && !collapsed && (
          <div className="hidden lg:block px-3.5 py-3.5 border-t border-slate-100 bg-[#FAF9F6]">
            {sidebarFooter}
          </div>
        )}
      </aside>

      <section
        aria-label={title}
        className="flex-1 min-w-0 w-full space-y-5 sm:space-y-6"
      >
        {children}
      </section>
    </div>
  );
};
