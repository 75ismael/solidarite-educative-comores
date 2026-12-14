import React, { useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import { ServerStats, ServicesResponse, SiteStatusData } from '../adminTypes';
import {
  Activity,
  Cpu,
  Database,
  HardDrive,
  MemoryStick,
  Power,
  RefreshCw,
  RotateCw,
  Server,
  ShieldAlert,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface InfraTabProps {
  stats: ServerStats | null;
  services: ServicesResponse | null;
  siteStatus: SiteStatusData | null;
  onRefresh: () => Promise<void>;
  onSiteStatusUpdated: (next: SiteStatusData) => void;
}

const formatBytes = (bytes?: number | null) => {
  if (!bytes || bytes <= 0) return '—';
  const units = ['o', 'Ko', 'Mo', 'Go', 'To'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
};

const formatUptime = (seconds?: number | null) => {
  if (seconds == null) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}j ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
};

const barColor = (pct?: number | null) => {
  if (pct == null) return 'bg-slate-300';
  if (pct >= 85) return 'bg-[#D95338]';
  if (pct >= 65) return 'bg-[#FFB627]';
  return 'bg-[#0E7C86]';
};

export const InfraTab: React.FC<InfraTabProps> = ({
  stats,
  services,
  siteStatus,
  onRefresh,
  onSiteStatusUpdated,
}) => {
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [form, setForm] = useState<SiteStatusData>(
    siteStatus || {
      maintenance_mode: false,
      maintenance_message: '',
      estimated_duration: '',
      email_confirmation_expiry_hours: 24,
      otp_expiry_minutes: 10,
    }
  );
  const [savingStatus, setSavingStatus] = useState(false);
  const [notifyUsers, setNotifyUsers] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    if (siteStatus) setForm(siteStatus);
  }, [siteStatus]);

  const handleServiceAction = async (service: string, action: 'restart' | 'reload') => {
    const label = action === 'restart' ? 'redémarrer' : 'recharger';
    if (!window.confirm(`Confirmer : ${label} le service systemd « ${service} » ?`)) return;
    setActionBusy(`${service}:${action}`);
    setActionFeedback(null);
    try {
      const res = await apiClient.post('/admin-dashboard/action/', { service, action });
      setActionFeedback({
        ok: Boolean(res.data.ok),
        text: `${service} (${action}) : ${res.data.output || 'Terminé'}`,
      });
      await onRefresh();
    } catch (err) {
      setActionFeedback({
        ok: false,
        text: formatApiError(err, `Échec de l'action ${action} sur ${service}.`),
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleSaveSiteStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStatus(true);
    setStatusFeedback(null);
    try {
      const res = await apiClient.patch<SiteStatusData & { notified_users_count?: number }>(
        '/cms/status/',
        { ...form, notify_users: notifyUsers }
      );
      onSiteStatusUpdated(res.data);
      const count = res.data.notified_users_count || 0;
      const notifyNote = notifyUsers
        ? ` (${count} utilisateur(s) informé(s) par e-mail)`
        : '';
      setNotifyUsers(false);
      setStatusFeedback({
        ok: true,
        text: `Paramètres système et mode maintenance enregistrés${notifyNote}.`,
      });
      await onRefresh();
    } catch (err) {
      setStatusFeedback({ ok: false, text: formatApiError(err, 'Erreur lors de la sauvegarde.') });
    } finally {
      setSavingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Métriques Serveur */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Processeur (CPU)</span>
            <Cpu className="w-4 h-4 text-[#0E7C86]" />
          </div>
          <div className="text-2xl font-display font-extrabold text-[#12355B]">
            {stats?.cpu_percent != null ? `${stats.cpu_percent}%` : '—'}
          </div>
          <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${barColor(stats?.cpu_percent)}`}
              style={{ width: `${Math.min(stats?.cpu_percent ?? 0, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {stats?.cpu_count || '—'} cœurs • Charge : {stats?.load_avg?.join(' / ') || '—'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Mémoire RAM</span>
            <MemoryStick className="w-4 h-4 text-[#12355B]" />
          </div>
          <div className="text-2xl font-display font-extrabold text-[#12355B]">
            {stats?.ram?.percent != null ? `${stats.ram.percent}%` : 'N/A'}
          </div>
          <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${barColor(stats?.ram?.percent)}`}
              style={{ width: `${Math.min(stats?.ram?.percent ?? 0, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatBytes(stats?.ram?.used)} / {formatBytes(stats?.ram?.total)}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Stockage Disque</span>
            <HardDrive className="w-4 h-4 text-[#FFB627]" />
          </div>
          <div className="text-2xl font-display font-extrabold text-[#12355B]">
            {stats?.disk ? `${stats.disk.percent}%` : '—'}
          </div>
          <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${barColor(stats?.disk?.percent)}`}
              style={{ width: `${Math.min(stats?.disk?.percent ?? 0, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {formatBytes(stats?.disk?.used)} / {formatBytes(stats?.disk?.total)}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Base & Disponibilité</span>
            <Database className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-sm font-bold px-2.5 py-0.5 rounded-full ${
                stats?.database?.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              {stats?.database?.ok ? `OK (${stats.database.latency_ms} ms)` : 'Hors ligne'}
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-600 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            Uptime : <strong>{formatUptime(stats?.uptime_seconds)}</strong>
          </p>
          <p className="mt-1 text-[11px] text-slate-400 truncate">
            {stats?.platform?.system} {stats?.platform?.release} • Python {stats?.platform?.python_version} •{' '}
            {stats?.database?.engine}
          </p>
        </div>
      </div>

      {!stats?.psutil_available && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <code>psutil</code> n&apos;est pas installé dans cet environnement Python : certaines métriques système
            (RAM détaillée, CPU exact) utilisent le mode repli. Installez <code>pip install psutil</code> sur le VPS.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 2. Services systemd */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#12355B]/5 text-[#12355B] flex items-center justify-center">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-[#12355B]">Services Systemd (Gunicorn &amp; Nginx)</h3>
                <p className="text-xs text-slate-500">Supervision et redémarrage sécurisé par liste blanche</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-[#12355B] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Actualiser
            </button>
          </div>

          {services?.note && (
            <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              {services.note}
            </div>
          )}

          {actionFeedback && (
            <div
              className={`mb-4 p-3 rounded-xl text-xs border flex items-start gap-2 ${
                actionFeedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {actionFeedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-all">{actionFeedback.text}</span>
            </div>
          )}

          <div className="space-y-3">
            {(services?.services || []).map((svc) => {
              const isActive = svc.active_state === 'active';
              const isMissing = svc.load_state === 'not-found' || svc.active_state === 'unavailable';
              const badgeCls = isActive
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : isMissing
                ? 'bg-slate-100 text-slate-600 border-slate-200'
                : 'bg-rose-50 text-rose-700 border-rose-200';
              return (
                <div
                  key={svc.name}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200/80 bg-[#F7FAFC]/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-bold text-[#12355B]">{svc.name}</span>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badgeCls}`}>
                        {svc.active_state} {svc.sub_state !== svc.active_state ? `(${svc.sub_state})` : ''}
                      </span>
                      {svc.main_pid && (
                        <span className="text-[11px] text-slate-500 font-mono">PID {svc.main_pid}</span>
                      )}
                      {svc.memory_bytes ? (
                        <span className="text-[11px] text-slate-500">{formatBytes(svc.memory_bytes)}</span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 truncate">{svc.description}</p>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!services?.available || isMissing || actionBusy !== null}
                      onClick={() => void handleServiceAction(svc.name, 'reload')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-[#12355B] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Reload
                    </button>
                    <button
                      type="button"
                      disabled={!services?.available || isMissing || actionBusy !== null}
                      onClick={() => void handleServiceAction(svc.name, 'restart')}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2 sm:py-1.5 rounded-xl text-xs font-semibold bg-[#12355B] hover:bg-[#0E7C86] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Power className="w-3.5 h-3.5" />
                      {actionBusy === `${svc.name}:restart` ? 'En cours...' : 'Redémarrer'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Mode Maintenance & Sécurité Auth */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
          <div className="flex items-center gap-2.5 mb-5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                form.maintenance_mode ? 'bg-rose-100 text-[#D95338]' : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[#12355B]">Mode Maintenance &amp; Sécurité</h3>
              <p className="text-xs text-slate-500">Contrôle immédiat de l&apos;accès public et durée des jetons</p>
            </div>
          </div>

          <form onSubmit={handleSaveSiteStatus} className="space-y-4">
            <label className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-[#F7FAFC] cursor-pointer">
              <div>
                <div className="text-sm font-bold text-[#12355B]">
                  {form.maintenance_mode ? 'Site en MAINTENANCE (HTTP 503)' : 'Site EN LIGNE (Public actif)'}
                </div>
                <p className="text-xs text-slate-500">
                  Les comptes Admin/Tech gardent un accès complet pendant la maintenance.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.maintenance_mode}
                onChange={(e) => setForm({ ...form, maintenance_mode: e.target.checked })}
                className="w-5 h-5 accent-[#D95338] cursor-pointer"
              />
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Message affiché aux visiteurs</label>
              <textarea
                rows={3}
                value={form.maintenance_message}
                onChange={(e) => setForm({ ...form, maintenance_message: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
              />
            </div>

            <label className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#12355B]">
                  Informer les utilisateurs par e-mail
                </div>
                <p className="text-[11px] text-slate-500">
                  {form.maintenance_mode
                    ? 'Envoie un avis de mise en maintenance (en copie cachée) aux comptes actifs.'
                    : 'Envoie un avis de fin de maintenance / remise en ligne aux comptes actifs.'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={notifyUsers}
                onChange={(e) => setNotifyUsers(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#0E7C86] cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Durée estimée</label>
                <input
                  type="text"
                  value={form.estimated_duration}
                  onChange={(e) => setForm({ ...form, estimated_duration: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Validité lien e-mail (h)</label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={form.email_confirmation_expiry_hours}
                  onChange={(e) =>
                    setForm({ ...form, email_confirmation_expiry_hours: Number(e.target.value) || 24 })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Validité OTP (min)</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={form.otp_expiry_minutes}
                  onChange={(e) => setForm({ ...form, otp_expiry_minutes: Number(e.target.value) || 10 })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
                />
              </div>
            </div>

            {statusFeedback && (
              <div
                className={`p-3 rounded-xl text-xs ${
                  statusFeedback.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                }`}
              >
                {statusFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={savingStatus}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-60"
            >
              {savingStatus ? 'Enregistrement...' : 'Appliquer les paramètres système'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
