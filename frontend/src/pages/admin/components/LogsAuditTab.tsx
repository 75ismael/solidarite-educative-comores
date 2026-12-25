import React, { useEffect, useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import { AuditLogItem, LogsResponse } from '../adminTypes';
import { FileText, RefreshCw, Search, ShieldCheck } from 'lucide-react';

interface LogsAuditTabProps {
  auditLogs: AuditLogItem[];
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  TECH: 'Tech',
  COORDINATOR: 'Coordinateur',
  VOLUNTEER: 'Bénévole',
  PARENT: 'Parent',
  TEACHER: 'Enseignant',
  FINANCIAL_OFFICER: 'Financier',
  SAFEGUARDING_OFFICER: 'Protection',
  VISITOR: 'Visiteur',
  ANONYMOUS: 'Anonyme',
};

const ROLE_BADGES: Record<string, string> = {
  ADMIN: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TECH: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  COORDINATOR: 'bg-teal-50 text-teal-700 border-teal-200',
  VOLUNTEER: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FINANCIAL_OFFICER: 'bg-amber-50 text-amber-800 border-amber-200',
  SAFEGUARDING_OFFICER: 'bg-rose-50 text-rose-700 border-rose-200',
  PARENT: 'bg-sky-50 text-sky-700 border-sky-200',
  TEACHER: 'bg-violet-50 text-violet-700 border-violet-200',
  ANONYMOUS: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const LogsAuditTab: React.FC<LogsAuditTabProps> = ({ auditLogs }) => {
  const [source, setSource] = useState<'journal' | 'app' | 'nginx_error' | 'nginx_access'>('journal');
  const [service, setService] = useState('gunicorn');
  const [level, setLevel] = useState('');
  const [linesCount, setLinesCount] = useState(100);
  const [searchText, setSearchText] = useState('');
  const [logs, setLogs] = useState<LogsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [auditQuery, setAuditQuery] = useState('');
  const [remoteAuditLogs, setRemoteAuditLogs] = useState<AuditLogItem[] | null>(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState('');

  const hasAuditFilter =
    roleFilter !== 'ALL' || statusFilter !== 'ALL' || auditQuery.trim().length > 0;

  const fetchAuditLogs = async (forceRefresh = false) => {
    if (!forceRefresh && !hasAuditFilter) {
      setRemoteAuditLogs(null);
      setAuditError('');
      return;
    }
    setAuditLoading(true);
    setAuditError('');
    try {
      const params = new URLSearchParams({ limit: '150' });
      if (roleFilter !== 'ALL') params.set('role', roleFilter);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (auditQuery.trim()) params.set('q', auditQuery.trim());
      const res = await apiClient.get<{ results?: AuditLogItem[] }>(
        `/admin-dashboard/audit/?${params.toString()}`
      );
      if (Array.isArray(res.data?.results)) {
        setRemoteAuditLogs(res.data.results);
      }
    } catch (err) {
      setAuditError(formatApiError(err, "Impossible de charger le journal d'audit."));
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    if (!hasAuditFilter) {
      setRemoteAuditLogs(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchAuditLogs(false);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [roleFilter, statusFilter, auditQuery]);

  const displayedAuditLogs = remoteAuditLogs ?? auditLogs;

  const fetchLogs = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        source,
        lines: String(linesCount),
      });
      if (level) params.set('level', level);
      if (source === 'journal' && service) params.set('service', service);
      const res = await apiClient.get<LogsResponse>(`/admin-dashboard/logs/?${params.toString()}`);
      setLogs(res.data);
    } catch (err) {
      setError(formatApiError(err, 'Impossible de charger les journaux.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLogs();
  }, [source, service, level, linesCount]);

  const filteredLines = (logs?.lines || []).filter((line) =>
    searchText.trim() ? line.toLowerCase().includes(searchText.trim().toLowerCase()) : true
  );

  return (
    <div className="space-y-6">
      {/* Explorateur de logs serveur */}
      <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#12355B]/5 text-[#12355B] flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[#12355B]">Journaux Serveur &amp; Application</h3>
              <p className="text-xs text-slate-500">Consultation temps réel sans accès SSH requis</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchLogs()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#12355B] hover:bg-[#0E7C86] text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Rafraîchir
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as typeof source)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
          >
            <option value="journal">Journald (systemctl)</option>
            <option value="app">Log Django (fichier)</option>
            <option value="nginx_error">Nginx Erreurs</option>
            <option value="nginx_access">Nginx Accès</option>
          </select>

          {source === 'journal' && (
            <select
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
            >
              <option value="gunicorn">Service: gunicorn</option>
              <option value="nginx">Service: nginx</option>
              <option value="postgresql">Service: postgresql</option>
              <option value="benevolat">Service: benevolat</option>
            </select>
          )}

          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
          >
            <option value="">Tous les niveaux</option>
            <option value="ERROR">ERROR uniquement</option>
            <option value="WARNING">WARNING uniquement</option>
            <option value="INFO">INFO uniquement</option>
          </select>

          <select
            value={linesCount}
            onChange={(e) => setLinesCount(Number(e.target.value))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
          >
            <option value={50}>50 dernières lignes</option>
            <option value={100}>100 dernières lignes</option>
            <option value={250}>250 dernières lignes</option>
            <option value={500}>500 dernières lignes</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filtrer un mot-clé..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs text-[#12355B]"
            />
          </div>
        </div>

        {(error || logs?.error) && (
          <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {error || logs?.error}
          </div>
        )}

        <div className="bg-[#0B192C] text-slate-100 rounded-2xl p-3 sm:p-4 font-mono text-[10.5px] sm:text-[11px] leading-relaxed max-h-[300px] sm:max-h-[380px] overflow-auto">
          {filteredLines.length === 0 ? (
            <div className="text-slate-400 italic">Aucune ligne de log correspondante.</div>
          ) : (
            filteredLines.map((line, idx) => {
              const isErr = /ERROR|CRITICAL|TRACEBACK|EXCEPTION/i.test(line);
              const isWarn = /WARN/i.test(line);
              return (
                <div
                  key={idx}
                  className={`whitespace-pre-wrap break-all py-0.5 border-b border-white/5 ${
                    isErr ? 'text-rose-300' : isWarn ? 'text-amber-300' : 'text-slate-200'
                  }`}
                >
                  {line}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Historique d'audit global (tous rôles) */}
      <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[#12355B]">
                Journal d&apos;Audit Global (Toute l&apos;application)
              </h3>
              <p className="text-xs text-slate-500">
                Traçabilité automatique des manipulations (admin, bénévoles, coordination, finance, protection, auth)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void fetchAuditLogs(true)}
            disabled={auditLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#12355B] hover:bg-[#0E7C86] text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`} />
            Actualiser l&apos;audit
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          <select
            aria-label="Filtrer par rôle"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
          >
            <option value="ALL">Tous les rôles</option>
            <option value="ADMIN">Admin</option>
            <option value="TECH">Tech</option>
            <option value="COORDINATOR">Coordinateur</option>
            <option value="VOLUNTEER">Bénévole</option>
            <option value="PARENT">Parent</option>
            <option value="TEACHER">Enseignant</option>
            <option value="FINANCIAL_OFFICER">Financier</option>
            <option value="SAFEGUARDING_OFFICER">Protection mineurs</option>
            <option value="ANONYMOUS">Anonyme / Non connecté</option>
          </select>

          <select
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
          >
            <option value="ALL">Tous les statuts</option>
            <option value="OK">OK (succès)</option>
            <option value="ERROR">ERROR (refus / échec)</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Rechercher dans le journal d'audit"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Auteur, action, cible, route, IP..."
              className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs text-[#12355B] bg-white"
            />
          </div>
        </div>

        {auditError && (
          <div className="mb-3 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
            {auditError}
          </div>
        )}

        {/* Tableau complet avec lignes et colonnes */}
        <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full table-auto border-collapse text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Date</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Rôle</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Auteur</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Méthode / Route</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Action</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Cible</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">Statut</th>
                <th className="py-2.5 px-3 border-b border-r border-slate-200">IP</th>
                <th className="py-2.5 px-3 border-b border-slate-200">Détails</th>
              </tr>
            </thead>
            <tbody>
              {displayedAuditLogs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 px-3 text-center text-slate-400">
                    Aucune manipulation enregistrée pour ces critères.
                  </td>
                </tr>
              ) : (
                displayedAuditLogs.map((log) => {
                  const roleCode = log.actor_role || 'ANONYMOUS';
                  const roleBadge = ROLE_BADGES[roleCode] || ROLE_BADGES.ANONYMOUS;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 whitespace-nowrap text-slate-500">
                        {new Date(log.created_at).toLocaleString('fr-FR')}
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleBadge}`}>
                          {ROLE_LABELS[roleCode] || roleCode}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 font-medium text-[#12355B]">
                        {log.actor_email || 'Système'}
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 font-mono text-[11px] text-slate-600 max-w-[200px] truncate" title={`${log.http_method || ''} ${log.path || ''}`}>
                        {log.http_method ? `${log.http_method} ` : ''}
                        {log.path || '—'}
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 font-mono text-[11px] text-[#12355B]">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 font-medium">
                        {log.target}
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === 'OK' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {log.status}
                          {log.status_code ? ` (${log.status_code})` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 border-b border-r border-slate-200 font-mono text-slate-500 whitespace-nowrap">
                        {log.ip_address || '—'}
                      </td>
                      <td className="py-2.5 px-3 border-b border-slate-200 text-slate-600 max-w-xs truncate" title={log.details}>
                        {log.details || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
