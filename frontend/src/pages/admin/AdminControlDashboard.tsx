import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { PlatformActivity, ServerStats, ServicesResponse, SiteStatusData } from './adminTypes';
import { InfraTab } from './components/InfraTab';
import { LogsAuditTab } from './components/LogsAuditTab';
import { UsersTab } from './components/UsersTab';
import { CmsTab } from './components/CmsTab';
import { DonationsTab } from './components/DonationsTab';
import { SessionFeedbackTab } from './components/SessionFeedbackTab';
import { TerritoriesAdminTab } from './components/TerritoriesAdminTab';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import {
  DashboardSidebarLayout,
  DashboardNavItem,
} from '../../components/DashboardSidebarLayout';
import { APP_VERSION } from '../../version';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  GraduationCap,
  Heart,
  HeartHandshake,
  LayoutDashboard,
  RefreshCw,
  Server,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';

type AdminTab = 'overview' | 'territories' | 'infra' | 'logs' | 'users' | 'cms' | 'donations' | 'session_feedback';

export const AdminControlDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<ServerStats | null>(null);
  const [services, setServices] = useState<ServicesResponse | null>(null);
  const [activity, setActivity] = useState<PlatformActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [error, setError] = useState('');

  const fetchAll = useCallback(async (isBackground = false) => {
    if (!isBackground) setRefreshing(true);
    setError('');
    try {
      const [statsRes, servicesRes, activityRes] = await Promise.all([
        apiClient.get<ServerStats>('/admin-dashboard/stats/'),
        apiClient.get<ServicesResponse>('/admin-dashboard/services/'),
        apiClient.get<PlatformActivity>('/admin-dashboard/activity/'),
      ]);
      setStats(statsRes.data);
      setServices(servicesRes.data);
      setActivity(activityRes.data);
    } catch (err) {
      setError(formatApiError(err, 'Erreur lors du chargement du centre de contrôle.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = window.setInterval(() => {
      void fetchAll(true);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchAll]);

  const handleSiteStatusUpdated = (next: SiteStatusData) => {
    setActivity((prev) => (prev ? { ...prev, site_status: next } : prev));
  };

  const maxDailySignup = Math.max(
    1,
    ...(activity?.users.signups_by_day || []).map((d) => d.signups)
  );

  const tabs: DashboardNavItem[] = [
    {
      id: 'overview',
      label: 'Vue globale',
      description: 'Indicateurs clés & activité',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: 'territories',
      label: 'Territoires & Bureaux',
      description: 'Îles, villes, bureaux & origines',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: 'infra',
      label: 'Serveur & Services',
      description: 'CPU, systemd & maintenance',
      icon: <Server className="w-4 h-4" />,
    },
    {
      id: 'logs',
      label: 'Journaux & Audit',
      description: 'Traces système & sécurité',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'users',
      label: 'Utilisateurs & Rôles',
      description: 'Comptes, droits & adhérents',
      icon: <Users className="w-4 h-4" />,
    },
    {
      id: 'cms',
      label: 'CMS & Contenu',
      description: 'Slides, Bureau, actualités & FAQ',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'donations',
      label: 'Dons & Soutiens',
      description: 'Promesses reçues & encaissements',
      icon: <Heart className="w-4 h-4" />,
    },
    {
      id: 'session_feedback',
      label: 'Retours & Mentorat',
      description: 'Problèmes signalés & notes admin',
      icon: <ClipboardCheck className="w-4 h-4" />,
    },
  ];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <span className="font-medium">Chargement du Centre de Contrôle JeMentore...</span>
      </div>
    );
  }

  const maintenanceActive = Boolean(activity?.site_status?.maintenance_mode);

  return (
    <div className="min-h-screen jm-apple-canvas py-4 sm:py-8">
      <div className="w-full px-3 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">
        {/* En-tête Centre de Contrôle */}
        <div className="jm-apple-card overflow-hidden">
          <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
          <div className="p-4 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold"
                  style={{ backgroundColor: 'var(--jm-accent)', color: 'var(--jm-accent-contrast)' }}
                >
                  <Activity className="w-3.5 h-3.5" />
                  Centre de Contrôle A à Z
                </span>
                <span
                  className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-mono font-bold"
                  style={{ backgroundColor: 'var(--jm-surface-subtle)', border: '1px solid var(--jm-border)' }}
                >
                  {APP_VERSION}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold ${
                    maintenanceActive ? 'jm-apple-badge-pending' : 'jm-apple-badge-verified'
                  }`}
                >
                  {maintenanceActive ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Site en MAINTENANCE
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Site EN LIGNE
                    </>
                  )}
                </span>
                <span className="text-[11px] sm:text-xs jm-apple-muted font-medium">
                  Connecté : <strong style={{ color: 'var(--jm-text)' }}>{user?.first_name || user?.email}</strong> ({user?.role_display || user?.role})
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold" style={{ color: 'var(--jm-text)' }}>
                Pilotage Complet Plateforme &amp; Infrastructure
              </h1>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <label
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--jm-surface-subtle)', border: '1px solid var(--jm-border)' }}
              >
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="accent-[#0A6B74]"
                />
                Auto 15s
              </label>

              <button
                type="button"
                onClick={() => void fetchAll()}
                disabled={refreshing}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: 'var(--jm-accent)', color: 'var(--jm-accent-contrast)' }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                Actualiser
              </button>

              <Link
                to="/coordination"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors"
                style={{ backgroundColor: 'var(--jm-surface-subtle)', border: '1px solid var(--jm-border)', color: 'var(--jm-text)' }}
              >
                <HeartHandshake className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--jm-accent)' }} />
                <span className="truncate">Coordination</span>
              </Link>

              <a
                href="/admin/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-colors"
                style={{ backgroundColor: 'var(--jm-surface-subtle)', border: '1px solid var(--jm-border)', color: 'var(--jm-text)' }}
              >
                <span className="truncate">Django Admin</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800">
            {error}
          </div>
        )}

        <TerritorialBanner user={user} />

        <DashboardSidebarLayout
          title="Menu Administrateur"
          subtitle={user?.first_name || user?.email}
          navAriaLabel="Menu du centre de contrôle"
          items={tabs}
          activeId={activeTab}
          onSelect={(id) => setActiveTab(id as AdminTab)}
          sidebarFooter={
            <div className="space-y-2 text-xs">
              <Link
                to="/profil"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0E7C86] text-[#12355B] font-semibold transition-colors"
              >
                <span>Mon profil &amp; sécurité</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#0E7C86]" />
              </Link>
            </div>
          }
        >

        {/* Contenu par onglet */}
        {activeTab === 'overview' && activity && (
          <div className="space-y-4 sm:space-y-6">
            {/* Cartes KPI 360° */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              <div className="jm-apple-card p-3.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">Utilisateurs</span>
                  <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
                </div>
                <div className="text-xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                  {activity.users.total}
                </div>
                <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                  +{activity.users.signups_7d} inscrits (7j) • {activity.users.active_7d} actifs (7j) •{' '}
                  {activity.users.verified} vérifiés
                </p>
              </div>

              <div className="jm-apple-card p-3.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">Élèves &amp; Demandes</span>
                  <GraduationCap className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
                </div>
                <div className="text-xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                  {activity.pedagogy.students_total} élèves
                </div>
                <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                  {activity.pedagogy.requests_pending} en attente • {activity.pedagogy.requests_matched} appairées •{' '}
                  {activity.pedagogy.objectives_achieved}/{activity.pedagogy.objectives_total} objectifs
                </p>
              </div>

              <div className="jm-apple-card p-3.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">Bénévoles &amp; Missions</span>
                  <Briefcase className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
                </div>
                <div className="text-xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                  {activity.volunteering.volunteers_verified} / {activity.volunteering.volunteers_total}
                </div>
                <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                  {activity.volunteering.volunteers_pending} en attente •{' '}
                  {activity.volunteering.missions_open} missions ouvertes
                </p>
              </div>

              <div className="jm-apple-card p-3.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">Binômes &amp; Séances</span>
                  <HeartHandshake className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
                </div>
                <div className="text-xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                  {activity.matching.pairings_active} binômes
                </div>
                <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                  {activity.matching.sessions_completed} / {activity.matching.sessions_total} séances complétées
                </p>
              </div>

              <div className="jm-apple-card p-3.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">Protection &amp; Alertes</span>
                  <ShieldAlert className="w-4 h-4 text-[#D95338] shrink-0" />
                </div>
                <div className="text-xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                  {activity.safeguarding.alerts_unresolved} alertes
                </div>
                <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                  {activity.safeguarding.reports_open} signalements en cours
                </p>
              </div>

              <div className="jm-apple-card p-3.5 sm:p-5 space-y-1.5 sm:space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">Finances &amp; CMS</span>
                  <Wallet className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
                </div>
                <div className="text-xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                  {activity.finance.donations_received_eur.toLocaleString('fr-FR')} €
                </div>
                <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                  {activity.cms.contacts_unaddressed} messages • {activity.cms.partners_pending} partenaires
                </p>
              </div>
            </div>

            {/* Graphique 14 jours + Répartition par rôle */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
              <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
                <h3 className="font-display font-bold text-[#12355B] mb-1">
                  Inscriptions sur les 14 derniers jours
                </h3>
                <p className="text-xs text-slate-500 mb-4 sm:mb-5">Évolution quotidienne des nouveaux comptes</p>
                <div className="overflow-x-auto no-scrollbar pb-1">
                  <div className="h-44 flex items-end gap-2 min-w-[440px]">
                  {activity.users.signups_by_day.map((d) => {
                    const heightPct = Math.round((d.signups / maxDailySignup) * 100);
                    return (
                      <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 group">
                        <span className="text-[10px] font-bold text-[#12355B] opacity-80">
                          {d.signups > 0 ? d.signups : ''}
                        </span>
                        <div className="w-full h-32 flex items-end bg-slate-100 rounded-lg overflow-hidden">
                          <div
                            className="w-full bg-[#0E7C86] group-hover:bg-[#12355B] transition-all rounded-t-md"
                            style={{ height: `${Math.max(heightPct, d.signups > 0 ? 12 : 4)}%` }}
                            title={`${d.date} : ${d.signups} inscription(s)`}
                          />
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {d.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
                <h3 className="font-display font-bold text-[#12355B] mb-1">Répartition par rôle</h3>
                <p className="text-xs text-slate-500 mb-4">Distribution des comptes de la plateforme</p>
                <div className="space-y-3">
                  {activity.users.by_role.map((row) => {
                    const pct = activity.users.total
                      ? Math.round((row.count / activity.users.total) * 100)
                      : 0;
                    return (
                      <div key={row.role} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#12355B]">{row.label}</span>
                          <span className="text-slate-500 font-mono">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#12355B]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'territories' && <TerritoriesAdminTab />}

        {activeTab === 'infra' && (
          <InfraTab
            stats={stats}
            services={services}
            siteStatus={activity?.site_status || null}
            onRefresh={() => fetchAll()}
            onSiteStatusUpdated={handleSiteStatusUpdated}
          />
        )}

        {activeTab === 'logs' && <LogsAuditTab auditLogs={activity?.recent_audit_logs || []} />}

        {activeTab === 'users' && <UsersTab />}

        {activeTab === 'cms' && <CmsTab />}

        {activeTab === 'donations' && <DonationsTab />}

        {activeTab === 'session_feedback' && <SessionFeedbackTab />}
        </DashboardSidebarLayout>
      </div>
    </div>
  );
};
