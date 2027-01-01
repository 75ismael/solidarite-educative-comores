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
  const [mobileFooterOpen, setMobileFooterOpen] = useState(false);
  const isLightCompact = variant === 'light-compact';

  return (
    <div className="flex flex-col lg:flex-row min-h-0 lg:min-h-screen w-full gap-3.5 sm:gap-5 lg:gap-6 items-start">
      <aside
        className={`w-full shrink-0 lg:sticky lg:top-24 overflow-hidden transition-[width] duration-200 ${
          isLightCompact
            ? `bg-white border border-[#E5E7EB] rounded-2xl ${collapsed ? 'lg:w-16' : 'lg:w-[236px]'}`
            : `jm-apple-card ${collapsed ? 'lg:w-16' : 'lg:w-64'}`
        }`}
      >
        <div
          className={`px-3 py-2 sm:px-3.5 sm:py-3 flex items-center gap-2 border-b ${
            collapsed ? 'lg:justify-center lg:px-2' : 'justify-between'
          }`}
          style={{
            backgroundColor: isLightCompact ? '#F5F5F7' : 'var(--jm-surface-subtle)',
            borderColor: isLightCompact ? '#E5E7EB' : 'var(--jm-border)',
          }}
        >
          <div className={`min-w-0 flex items-center gap-2 lg:block ${collapsed ? 'lg:hidden' : ''}`}>
            <p
              className="text-[11px] font-bold uppercase tracking-[0.12em] leading-snug truncate"
              style={{ color: isLightCompact ? '#0A6B74' : 'var(--jm-accent)' }}
            >
              {title}
            </p>
            {subtitle && (
              <p
                className={`hidden lg:block text-xs font-medium mt-0.5 leading-snug truncate ${
                  isLightCompact ? 'text-[#4B5563]' : 'jm-apple-muted'
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {sidebarFooter && (
              <button
                type="button"
                onClick={() => setMobileFooterOpen((prev) => !prev)}
                aria-expanded={mobileFooterOpen}
                aria-label={mobileFooterOpen ? 'Masquer les raccourcis' : 'Afficher les raccourcis'}
                className={`lg:hidden inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                  isLightCompact
                    ? 'bg-white border-[#E5E7EB] text-[#4B5563] hover:text-[#111827]'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-[#12355B]'
                }`}
              >
                <span>Raccourcis</span>
                {mobileFooterOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}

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
          className={`flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar px-2.5 py-2 lg:overflow-visible lg:flex-col lg:items-stretch lg:gap-1.5 ${
            collapsed ? 'lg:p-2' : 'lg:p-2'
          }`}
        >
          {items.map((item) => {
            const active = activeId === item.id;
            const badgeClass = BADGE_CLASSES[item.badgeTone || 'gold'];

            if (isLightCompact) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`group relative shrink-0 lg:shrink lg:w-full inline-flex lg:flex items-center gap-1.5 rounded-full lg:rounded-xl text-left transition-colors cursor-pointer border whitespace-nowrap ${
                    collapsed
                      ? 'px-3 py-1.5 lg:p-2 lg:justify-center'
                      : 'px-3 py-1.5 lg:px-2.5 lg:py-2 lg:justify-between lg:gap-2'
                  } ${
                    active
                      ? 'bg-[#0A6B74]/10 border-[#0A6B74]/30 text-[#0A6B74] lg:bg-[#F5F5F7] lg:border-[#D1D5DB] lg:text-[#111827]'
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
                    className={`flex items-center gap-1.5 lg:gap-2 min-w-0 ${
                      collapsed ? 'lg:justify-center lg:w-auto' : 'lg:justify-start lg:w-auto'
                    }`}
                  >
                    <span
                      className={`relative w-5 h-5 lg:w-7 lg:h-7 rounded-md lg:rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        active
                          ? 'text-[#0A6B74] lg:bg-white lg:border lg:border-[#E5E7EB]'
                          : 'text-[#4B5563] lg:bg-[#F5F5F7] group-hover:text-[#111827]'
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

                    <span
                      className={`text-xs lg:text-[12.5px] leading-snug whitespace-nowrap ${
                        active ? 'font-bold text-[#0A6B74] lg:text-[#111827]' : 'font-semibold text-[#111827]'
                      } ${collapsed ? 'lg:hidden' : ''}`}
                    >
                      {item.label}
                    </span>
                  </div>

                  <div className={`flex items-center gap-1 ml-0.5 lg:ml-auto shrink-0 ${collapsed ? 'lg:hidden' : ''}`}>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                        {item.badge}
                      </span>
                    )}
                    {item.count !== undefined && (
                      <span
                        className={`min-w-[1.35rem] lg:min-w-[1.5rem] text-center px-1.5 py-0.5 rounded-full text-[10.5px] lg:text-[11px] font-bold ${
                          active
                            ? 'bg-white text-[#0A6B74] lg:text-[#111827] border border-[#0A6B74]/25 lg:border-[#E5E7EB]'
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
                className={`group relative shrink-0 lg:shrink lg:w-full inline-flex lg:flex items-center gap-1.5 rounded-full lg:rounded-xl text-left transition-colors cursor-pointer border whitespace-nowrap lg:whitespace-normal ${
                  collapsed
                    ? 'px-3 py-1.5 lg:p-2 lg:justify-center'
                    : 'px-3 py-1.5 lg:p-3 lg:justify-between lg:gap-2.5'
                } ${
                  active
                    ? 'bg-[#0A6B74]/10 border-[#0A6B74]/25 text-[#0A6B74]'
                    : 'bg-white lg:bg-transparent border-[#E5E7EB] lg:border-transparent text-slate-700 hover:bg-slate-100/80 lg:hover:bg-slate-50 hover:text-[#12355B]'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6B74] focus-visible:ring-offset-1`}
              >
                {active && !collapsed && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#0A6B74]"
                  />
                )}
                <div
                  className={`flex items-center gap-1.5 lg:gap-2.5 min-w-0 ${
                    collapsed ? 'lg:justify-center lg:w-auto' : 'lg:justify-start lg:w-auto'
                  }`}
                >
                  <span
                    className={`relative w-5 h-5 lg:w-8 lg:h-8 rounded-md lg:rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'text-[#0A6B74] lg:bg-white lg:border lg:border-[#0A6B74]/25'
                        : 'text-slate-500 lg:bg-slate-100 group-hover:lg:bg-[#EAF7F8] group-hover:text-[#0E7C86]'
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

                  <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
                    <span
                      className={`block text-xs lg:text-sm font-bold leading-tight whitespace-nowrap lg:whitespace-normal ${
                        active ? 'text-[#0A6B74]' : 'text-[#12355B]'
                      }`}
                    >
                      {item.label}
                    </span>
                    {item.description && (
                      <span
                        className={`hidden lg:block text-[11px] mt-0.5 leading-snug ${
                          active ? 'text-[#334155]' : 'text-slate-600'
                        }`}
                      >
                        {item.description}
                      </span>
                    )}
                  </div>
                </div>

                {/* Compteurs/badges et chevron */}
                <div className={`flex items-center gap-1 lg:gap-1.5 shrink-0 ${collapsed ? 'lg:hidden' : ''}`}>
                  {item.count !== undefined && (
                    <span
                      className={`px-1.5 lg:px-2 py-0.5 rounded-full text-[10.5px] lg:text-[11px] font-extrabold ${
                        active
                          ? 'bg-white text-[#0A6B74] border border-[#0A6B74]/25'
                          : 'bg-slate-100 text-[#12355B]'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                  {item.badge && (
                    <span className={`px-1.5 lg:px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeClass}`}>
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight
                    className={`hidden lg:block w-3.5 h-3.5 transition-transform ${
                      active
                        ? 'text-[#0A6B74] translate-x-0.5'
                        : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </nav>

        {sidebarFooter && !collapsed && (
          <div
            className={`${mobileFooterOpen ? 'block' : 'hidden'} lg:block px-3 py-2.5 lg:px-3.5 lg:py-3.5 border-t`}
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
        className="flex-1 min-w-0 w-full space-y-4 sm:space-y-6"
      >
        {children}
      </section>
    </div>
  );
};
