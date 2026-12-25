import React, { useEffect, useState } from 'react';
import { apiClient, extractResults } from '../../api/client';
import { notifyError } from '../../utils/errorBus';
import { Reveal } from '../../components/Reveal';
import { ShieldAlert, Lock, CheckCircle2, FileText, Clock } from 'lucide-react';

interface ConfidentialReportItem {
  id: number;
  report_number: string;
  reporter_name?: string;
  reporter_contact?: string;
  reporter_role: string;
  category: string;
  category_display: string;
  details: string;
  status: string;
  status_display: string;
  investigation_log?: string;
  created_at: string;
}

export const SafeguardingDashboard: React.FC = () => {
  const [reports, setReports] = useState<ConfidentialReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<ConfidentialReportItem | null>(null);
  const [logInput, setLogInput] = useState('');
  const [statusInput, setStatusInput] = useState('UNDER_INVESTIGATION');

  const fetchReports = async () => {
    try {
      const res = await apiClient.get<ConfidentialReportItem[]>('/safeguarding/reports/');
      setReports(extractResults<ConfidentialReportItem>(res.data));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleUpdateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    try {
      const updatedLog = selectedReport.investigation_log
        ? `${selectedReport.investigation_log}\n[${new Date().toLocaleString('fr-FR')}] : ${logInput}`
        : `[${new Date().toLocaleString('fr-FR')}] : ${logInput}`;

      await apiClient.patch(`/safeguarding/reports/${selectedReport.id}/`, {
        status: statusInput,
        investigation_log: updatedLog,
      });

      setSelectedReport(null);
      setLogInput('');
      fetchReports();
    } catch (err) {
      notifyError(err, "Erreur lors de la mise à jour du dossier de signalement.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <span>Chargement de l&apos;espace confidentiel...</span>
      </div>
    );
  }

  const openReportsCount = reports.filter((r) => r.status !== 'CLOSED').length;
  const closedReportsCount = reports.filter((r) => r.status === 'CLOSED').length;

  return (
    <div className="bg-[#F7FAFC] min-h-screen pb-16">
      {/* En-tête JeMentore */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-25" aria-hidden="true" />
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-10 relative z-10">
          <div className="jm-hero-enter space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-300/30 text-rose-100 text-xs font-bold">
              <Lock className="w-3.5 h-3.5 text-[#F26B4F]" />
              <span>Espace Restreint — Référent Protection des Mineurs (F15)</span>
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-white">
              Signalements Confidentiels &amp; Protocoles d&apos;Urgence
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
              Ces dossiers sont protégés par le secret professionnel et le protocole de sauvegarde des mineurs.
            </p>
          </div>
        </div>
        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 space-y-5 sm:space-y-6">
        {/* Barre KPI */}
        <Reveal variant="up">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Dossiers reçus</span>
                <FileText className="w-4 h-4 text-[#12355B] shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#12355B]">{reports.length}</div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Total signalements</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">À traiter</span>
                <Clock className="w-4 h-4 text-[#D95338] shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#D95338]">{openReportsCount}</div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Nécessitent un suivi</p>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Dossiers clôturés</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-emerald-700">{closedReportsCount}</div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Mesures déployées et archivées</p>
            </div>
          </div>
        </Reveal>

        <Reveal variant="up">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-[#F7FAFC] flex items-center justify-between">
              <h2 className="font-display font-bold text-sm sm:text-base text-[#12355B] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#D95338]" />
                <span>Dossiers de signalement reçus ({reports.length})</span>
              </h2>
            </div>

            {reports.length === 0 ? (
              <div className="p-12 text-center text-xs sm:text-sm text-slate-500">
                Aucun signalement en attente de traitement.
              </div>
            ) : (
              <>
                {/* Vue Mobile Cartes */}
                <div className="md:hidden divide-y divide-slate-100">
                  {reports.map((r) => (
                    <div key={r.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-[#F7FAFC] border border-slate-200 text-[#12355B]">
                          {r.report_number}
                        </span>
                        <span className="text-xs text-slate-500">
                          {new Date(r.created_at).toLocaleDateString('fr-FR')}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-bold text-sm text-[#12355B]">{r.category_display}</h3>
                        <p className="text-xs text-slate-600">
                          Déclarant : {r.reporter_role} {r.reporter_name ? `(${r.reporter_name})` : '(Anonyme)'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                          {r.status_display}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedReport(r);
                            setStatusInput(r.status);
                          }}
                          className="px-3.5 py-2 rounded-xl bg-[#12355B] hover:bg-[#1B497A] text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          Consulter &amp; Traiter
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Vue Desktop Tableau */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-[#F7FAFC] text-[#12355B] uppercase text-[11px] font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3.5 px-4">Dossier</th>
                        <th className="py-3.5 px-4">Date</th>
                        <th className="py-3.5 px-4">Motif / Risque</th>
                        <th className="py-3.5 px-4">Déclarant</th>
                        <th className="py-3.5 px-4">Statut</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {reports.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-[#12355B]">
                            {r.report_number}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-slate-500">
                            {new Date(r.created_at).toLocaleDateString('fr-FR')}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-[#12355B]">
                            {r.category_display}
                          </td>
                          <td className="py-3.5 px-4">
                            {r.reporter_role} {r.reporter_name ? `(${r.reporter_name})` : '(Anonyme)'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                              {r.status_display}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedReport(r);
                                setStatusInput(r.status);
                              }}
                              className="px-3.5 py-1.5 rounded-xl bg-[#12355B] hover:bg-[#1B497A] text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              Consulter &amp; Traiter
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </Reveal>
      </div>

      {/* Modal Traitement Signalement */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-xs font-bold font-mono text-[#D95338] bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                    {selectedReport.report_number}
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#12355B] mt-1.5">
                    {selectedReport.category_display}
                  </h3>
                  <span className="text-xs text-slate-500">
                    Déclaré par : {selectedReport.reporter_role} • Contact : {selectedReport.reporter_contact || 'Non communiqué'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  aria-label="Fermer la fenêtre"
                  className="text-slate-400 hover:text-[#12355B] p-1.5 rounded-lg hover:bg-slate-100 font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2">
                <strong className="block text-xs text-[#12355B] uppercase tracking-wide">
                  Faits signalés :
                </strong>
                <div className="p-3.5 bg-[#F7FAFC] rounded-2xl border border-slate-200 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {selectedReport.details}
                </div>
              </div>

              {selectedReport.investigation_log && (
                <div className="space-y-2">
                  <strong className="block text-xs text-[#12355B] uppercase tracking-wide">
                    Historique des mesures prises :
                  </strong>
                  <div className="p-3 bg-[#EAF7F8] rounded-xl border border-[#0E7C86]/25 text-xs font-mono text-slate-700 whitespace-pre-line">
                    {selectedReport.investigation_log}
                  </div>
                </div>
              )}

              <form onSubmit={handleUpdateReport} className="space-y-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Statut du dossier
                  </label>
                  <select
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value)}
                    className="w-full text-xs sm:text-sm px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] focus:outline-none focus:border-[#0E7C86]"
                  >
                    <option value="UNDER_INVESTIGATION">En cours de traitement confidentiel</option>
                    <option value="ACTION_TAKEN">Mesures de protection déployées</option>
                    <option value="CLOSED">Dossier résolu et clôturé</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Ajouter une note de suivi / Décision prise
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Ex: Échange téléphonique avec la famille le 22/10, bénévole remplacé..."
                    value={logInput}
                    onChange={(e) => setLogInput(e.target.value)}
                    className="w-full text-xs sm:text-sm p-3 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReport(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Fermer
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#12355B] hover:bg-[#1B497A] text-white text-xs font-bold shadow cursor-pointer"
                  >
                    Enregistrer la mise à jour
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
