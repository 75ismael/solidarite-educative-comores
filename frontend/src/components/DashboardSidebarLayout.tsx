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
  variant?: 'default' | 'light-compact';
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
  variant = 'default',
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(true);
  const isLightCompact = variant === 'light-compact';

  return (
    <div className="flex flex-col lg:flex-row min-h-screen w-full gap-4 sm:gap-5 lg:gap-6 items-start">
      <aside
        className={`w-full shrink-0 lg:sticky lg:top-24 overflow-hidden transition-[width] duration-200 ${
          isLightCompact
            ? `bg-white border border-[#E5E7EB] rounded-2xl ${collapsed ? 'lg:w-16' : 'lg:w-[236px]'}`
            : `jm-apple-card ${collapsed ? 'lg:w-16' : 'lg:w-64'}`
        }`}
      >
        <div
          className={`px-3.5 py-3 flex items-center gap-2 border-b ${
            collapsed ? 'lg:justify-center lg:px-2' : 'justify-between'
          }`}
          style={{
            backgroundColor: isLightCompact ? '#F5F5F7' : 'var(--jm-surface-subtle)',
            borderColor: isLightCompact ? '#E5E7EB' : 'var(--jm-border)',
          }}
        >
          <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <p
              className="text-[11px] font-bold uppercase tracking-[0.12em] leading-snug"
              style={{ color: isLightCompact ? '#0A6B74' : 'var(--jm-accent)' }}
            >
              {title}
            </p>
            {subtitle && (
              <p
                className={`text-xs font-medium mt-0.5 leading-snug ${
                  isLightCompact ? 'text-[#4B5563]' : 'jm-apple-muted'
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Masquer le menu mobile' : 'Afficher le menu mobile'}
              className={`lg:hidden inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                isLightCompact ? 'text-[#4B5563] hover:text-[#111827]' : 'jm-apple-muted hover:text-[var(--jm-text)]'
              }`}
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
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-xl border transition-colors cursor-pointer"
              style={{
                borderColor: isLightCompact ? '#E5E7EB' : 'var(--jm-border)',
                backgroundColor: isLightCompact ? '#FFFFFF' : 'var(--jm-surface)',
                color: isLightCompact ? '#111827' : 'var(--jm-text)',
              }}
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
          } grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-1.5 ${
            collapsed ? 'p-2.5 lg:p-2' : 'p-2'
          }`}
        >
          {items.map((item, idx) => {
            const active = activeId === item.id;
            const badgeClass = BADGE_CLASSES[item.badgeTone || 'gold'];
            const spanFullOnMobile =
              items.length % 2 === 1 && idx === items.length - 1
                ? 'col-span-2 sm:col-span-1'
                : '';

            if (isLightCompact) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`group relative w-full flex flex-col lg:flex-row lg:items-center gap-1.5 rounded-xl text-left transition-colors cursor-pointer border ${spanFullOnMobile} ${
                    collapsed
                      ? 'p-2.5 lg:p-2 lg:justify-center'
                      : 'px-2.5 py-2 lg:justify-between lg:gap-2'
                  } ${
                    active
                      ? 'bg-[#F5F5F7] border-[#D1D5DB] text-[#111827]'
                      : 'bg-white lg:bg-transparent border-[#E5E7EB] lg:border-transparent text-[#4B5563] hover:bg-[#F5F5F7]/70 hover:text-[#111827]'
                  }`}
                >
                  {active && !collapsed && (
                    <span
                      aria-hidden="true"
                      className="hidden lg:block absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#0A6B74]"
                    />
                  )}
                  <div
                    className={`flex items-start lg:items-center gap-2 w-full min-w-0 ${
                      collapsed ? 'justify-between lg:justify-center lg:w-auto' : 'justify-between lg:justify-start lg:w-auto'
                    }`}
                  >
                    <span
                      className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        active
                          ? 'bg-white text-[#0A6B74] border border-[#E5E7EB]'
                          : 'bg-[#F5F5F7] text-[#4B5563] group-hover:text-[#111827]'
                      }`}
                    >
                      {item.icon}
                      {collapsed && (item.badge || (item.count !== undefined && Number(item.count) > 0)) && (
                        <span
                          aria-hidden="true"
                          className="hidden lg:block absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#0A6B74] ring-2 ring-white"
                        />
                      )}
                    </span>

                    <div className="flex lg:hidden items-center gap-1 shrink-0">
                      {item.count !== undefined && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#F5F5F7] text-[#111827] border border-[#E5E7EB]">
                          {item.count}
                        </span>
                      )}
                      {item.badge && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                          {item.badge}
                        </span>
                      )}
                    </div>

                    <div className={collapsed ? 'hidden' : 'hidden lg:block min-w-0 flex-1'}>
                      <span
                        className={`block text-[12.5px] leading-snug whitespace-nowrap ${
                          active ? 'font-bold text-[#111827]' : 'font-semibold text-[#111827]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                  </div>

                  <span className="lg:hidden block text-xs font-semibold leading-snug text-[#111827]">
                    {item.label}
                  </span>

                  <div className={collapsed ? 'hidden' : 'hidden lg:flex items-center gap-1 ml-auto shrink-0'}>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                        {item.badge}
                      </span>
                    )}
                    {item.count !== undefined && (
                      <span
                        className={`min-w-[1.5rem] text-center px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                          active
                            ? 'bg-white text-[#111827] border border-[#E5E7EB]'
                            : 'bg-[#F5F5F7] text-[#4B5563]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </div>
                </button>
              );
            }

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
          <div
            className="hidden lg:block px-3.5 py-3.5 border-t"
            style={{
              backgroundColor: isLightCompact ? '#F5F5F7' : '#FAF9F6',
              borderColor: isLightCompact ? '#E5E7EB' : '#F1F5F9',
            }}
          >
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
