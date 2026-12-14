import React, { useEffect, useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import { AuditLogItem, LogsResponse } from '../adminTypes';
import { FileText, RefreshCw, Search, ShieldCheck } from 'lucide-react';

interface LogsAuditTabProps {
  auditLogs: AuditLogItem[];
}

export const LogsAuditTab: React.FC<LogsAuditTabProps> = ({ auditLogs }) => {
  const [source, setSource] = useState<'journal' | 'app' | 'nginx_error' | 'nginx_access'>('journal');
  const [service, setService] = useState('gunicorn');
  const [level, setLevel] = useState('');
  const [linesCount, setLinesCount] = useState(100);
  const [searchText, setSearchText] = useState('');
  const [logs, setLogs] = useState<LogsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

      {/* Historique d'audit admin */}
      <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-[#12355B]">Journal d&apos;Audit Administrateur</h3>
            <p className="text-xs text-slate-500">Traçabilité des actions sensibles (services, maintenance, comptes)</p>
          </div>
        </div>

        {/* Vue Mobile Cartes */}
        <div className="md:hidden space-y-2.5">
          {auditLogs.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Aucune action enregistrée pour le moment.
            </div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-3.5 rounded-2xl border border-slate-200 bg-[#F7FAFC]/70 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[11px] text-[#12355B] truncate">{log.action}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      log.status === 'OK' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
                <div className="text-slate-700 font-semibold break-all">{log.target}</div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                  <span className="truncate">{log.actor_email || 'Système'}</span>
                  <span>{new Date(log.created_at).toLocaleString('fr-FR')}</span>
                </div>
                {log.details && (
                  <p className="text-[11px] text-slate-600 break-words pt-1 border-t border-slate-200/70">
                    {log.details}
                  </p>
                )}
              </div>
            ))
          )}
        </div>

        {/* Vue Desktop Tableau */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Auteur</th>
                <th className="py-2.5 pr-3">Action</th>
                <th className="py-2.5 pr-3">Cible</th>
                <th className="py-2.5 pr-3">Statut</th>
                <th className="py-2.5 pr-3">IP</th>
                <th className="py-2.5">Détails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Aucune action enregistrée pour le moment.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                      {new Date(log.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#12355B]">{log.actor_email || 'Système'}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px]">{log.action}</td>
                    <td className="py-2.5 pr-3 font-medium">{log.target}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.status === 'OK' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">{log.ip_address || '—'}</td>
                    <td className="py-2.5 text-slate-600 max-w-xs truncate" title={log.details}>
                      {log.details || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
