import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, formatApiError } from '../../../api/client';
import {
  CheckCircle2,
  Clock,
  Heart,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from 'lucide-react';

export interface DonationRecord {
  id: number;
  donor_name: string;
  donor_email: string;
  is_anonymous: boolean;
  amount: string;
  currency: 'EUR' | 'KMF';
  amount_eur: string;
  status: 'PLEDGED' | 'RECEIVED';
  status_display: string;
  allocation: string;
  payment_method: string;
  received_at: string;
  notes: string;
}

export const DonationsTab: React.FC = () => {
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PLEDGED' | 'RECEIVED'>('ALL');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState({
    donor_name: '',
    donor_email: '',
    amount: '50',
    currency: 'EUR' as 'EUR' | 'KMF',
    status: 'RECEIVED' as 'PLEDGED' | 'RECEIVED',
    allocation: 'Soutien scolaire général',
    payment_method: 'Virement bancaire',
    received_at: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [editingNotesId, setEditingNotesId] = useState<number | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<DonationRecord[]>('/finance/donations/');
      setDonations(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible de charger les dons.') });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDonations();
  }, [fetchDonations]);

  const handleToggleStatus = async (donation: DonationRecord) => {
    const nextStatus = donation.status === 'RECEIVED' ? 'PLEDGED' : 'RECEIVED';
    setBusyId(donation.id);
    setFeedback(null);
    try {
      const res = await apiClient.patch<DonationRecord>(`/finance/donations/${donation.id}/`, {
        status: nextStatus,
      });
      setDonations((prev) => prev.map((d) => (d.id === donation.id ? res.data : d)));
      setFeedback({
        ok: true,
        text:
          nextStatus === 'RECEIVED'
            ? `Don de ${donation.donor_name} marqué comme encaissé.`
            : `Don de ${donation.donor_name} replacé en promesse en attente.`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible de modifier le statut.') });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNotes = async (donation: DonationRecord) => {
    setBusyId(donation.id);
    setFeedback(null);
    try {
      const res = await apiClient.patch<DonationRecord>(`/finance/donations/${donation.id}/`, {
        notes: notesDraft.trim(),
      });
      setDonations((prev) => prev.map((d) => (d.id === donation.id ? res.data : d)));
      setEditingNotesId(null);
      setFeedback({ ok: true, text: 'Note interne enregistrée.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible d’enregistrer la note.') });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (donation: DonationRecord) => {
    if (!window.confirm(`Supprimer le don de « ${donation.donor_name} » (${donation.amount} ${donation.currency}) ?`)) {
      return;
    }
    setBusyId(donation.id);
    setFeedback(null);
    try {
      await apiClient.delete(`/finance/donations/${donation.id}/`);
      setDonations((prev) => prev.filter((d) => d.id !== donation.id));
      setFeedback({ ok: true, text: 'Don supprimé.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible de supprimer le don.') });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.donor_name.trim()) {
      setFeedback({ ok: false, text: 'Veuillez indiquer le nom du donateur.' });
      return;
    }
    setCreating(true);
    setFeedback(null);
    try {
      const res = await apiClient.post<DonationRecord>('/finance/donations/', {
        ...newForm,
        donor_name: newForm.donor_name.trim(),
        donor_email: newForm.donor_email.trim(),
        amount: parseFloat(newForm.amount) || 0,
        notes: newForm.notes.trim(),
      });
      setDonations((prev) => [res.data, ...prev]);
      setShowCreate(false);
      setNewForm({
        donor_name: '',
        donor_email: '',
        amount: '50',
        currency: 'EUR',
        status: 'RECEIVED',
        allocation: 'Soutien scolaire général',
        payment_method: 'Virement bancaire',
        received_at: new Date().toISOString().split('T')[0],
        notes: '',
      });
      setFeedback({ ok: true, text: 'Don enregistré avec succès.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Impossible de créer ce don.') });
    } finally {
      setCreating(false);
    }
  };

  const filtered = donations.filter((d) =>
    statusFilter === 'ALL' ? true : d.status === statusFilter
  );
  const receivedCount = donations.filter((d) => d.status === 'RECEIVED').length;
  const pledgedCount = donations.filter((d) => d.status === 'PLEDGED').length;
  const totalReceivedEur = donations
    .filter((d) => d.status === 'RECEIVED')
    .reduce((sum, d) => sum + (parseFloat(d.amount_eur) || 0), 0);

  return (
    <div className="space-y-5">
      {/* En-tête + indicateurs internes */}
      <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#12355B] flex items-center gap-2">
              <Heart className="w-5 h-5 text-[#F26B4F]" />
              Gestion interne des dons
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Suivi confidentiel des promesses reçues via la page publique et validation des encaissements.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchDonations()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#12355B] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Actualiser
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter un don
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#F7FAFC] border border-slate-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase text-slate-500">Total encaissé</div>
              <div className="text-xl font-display font-extrabold text-[#12355B]">
                {totalReceivedEur.toLocaleString('fr-FR')} €
              </div>
            </div>
            <Wallet className="w-5 h-5 text-[#0E7C86]" />
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase text-emerald-700">Dons validés</div>
              <div className="text-xl font-display font-extrabold text-emerald-900">{receivedCount}</div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase text-amber-800">Promesses en attente</div>
              <div className="text-xl font-display font-extrabold text-amber-900">{pledgedCount}</div>
            </div>
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs sm:text-sm font-medium ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Formulaire d'ajout manuel */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-5 shadow-xs space-y-4"
        >
          <h3 className="font-display text-sm font-bold text-[#12355B]">Enregistrer un don manuellement</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Donateur *</label>
              <input
                type="text"
                required
                value={newForm.donor_name}
                onChange={(e) => setNewForm({ ...newForm, donor_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">E-mail</label>
              <input
                type="email"
                value={newForm.donor_email}
                onChange={(e) => setNewForm({ ...newForm, donor_email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Montant *</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={newForm.amount}
                  onChange={(e) => setNewForm({ ...newForm, amount: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Devise</label>
                <select
                  value={newForm.currency}
                  onChange={(e) => setNewForm({ ...newForm, currency: e.target.value as 'EUR' | 'KMF' })}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-[#12355B]"
                >
                  <option value="EUR">EUR</option>
                  <option value="KMF">KMF</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Affectation</label>
              <input
                type="text"
                value={newForm.allocation}
                onChange={(e) => setNewForm({ ...newForm, allocation: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Moyen de paiement</label>
              <input
                type="text"
                value={newForm.payment_method}
                onChange={(e) => setNewForm({ ...newForm, payment_method: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Statut</label>
              <select
                value={newForm.status}
                onChange={(e) => setNewForm({ ...newForm, status: e.target.value as 'PLEDGED' | 'RECEIVED' })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
              >
                <option value="RECEIVED">Encaissé et vérifié</option>
                <option value="PLEDGED">Promesse de don</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Notes internes</label>
            <input
              type="text"
              placeholder="Référence virement, précision..."
              value={newForm.notes}
              onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-[#12355B]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {/* Filtres & liste */}
      <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
          {(
            [
              ['ALL', `Tous (${donations.length})`],
              ['PLEDGED', `Promesses (${pledgedCount})`],
              ['RECEIVED', `Encaissés (${receivedCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === key
                  ? 'bg-[#12355B] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tableau structuré en lignes et colonnes */}
        <div className="w-full overflow-x-auto">
          <table className="w-full table-auto min-w-[1060px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#12355B] text-white text-[11px] font-bold uppercase tracking-wider">
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center w-12">
                  ID
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Donateur
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  E-mail
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-right whitespace-nowrap">
                  Montant
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Affectation
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 whitespace-nowrap">
                  Paiement
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center">
                  Statut
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 whitespace-nowrap">
                  Date
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Notes internes
                </th>
                <th scope="col" className="px-3 py-3 text-center">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-xs text-slate-500 border-t border-slate-200 bg-white"
                  >
                    Chargement des dons...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-10 text-center text-xs sm:text-sm text-slate-500 border-t border-slate-200 bg-white"
                  >
                    Aucun don dans cette catégorie pour le moment.
                  </td>
                </tr>
              ) : (
                filtered.map((don) => (
                  <tr
                    key={don.id}
                    className="odd:bg-white even:bg-slate-50/70 hover:bg-[#EAF7F8]/45 transition-colors"
                  >
                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center font-mono text-[11px] font-semibold text-slate-500">
                      #{don.id}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200">
                      <div className="font-bold text-[#12355B]">{don.donor_name}</div>
                      {don.is_anonymous && (
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                          Anonyme demandé
                        </span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-600 whitespace-nowrap">
                      {don.donor_email || <span className="text-slate-400">—</span>}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-right whitespace-nowrap">
                      <div className="font-bold text-[#0E7C86]">
                        {parseFloat(don.amount).toLocaleString('fr-FR')} {don.currency}
                      </div>
                      {don.currency !== 'EUR' && don.amount_eur && (
                        <div className="text-[11px] text-slate-400">
                          ≈ {parseFloat(don.amount_eur).toLocaleString('fr-FR')} €
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-700">
                      {don.allocation}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-600 whitespace-nowrap">
                      {don.payment_method || '—'}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          don.status === 'RECEIVED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {don.status_display}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                      {don.received_at}
                    </td>

                    <td className="px-3 py-2.5 border-t border-r border-slate-200 min-w-[200px]">
                      {editingNotesId === don.id ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={notesDraft}
                            onChange={(e) => setNotesDraft(e.target.value)}
                            placeholder="Référence ou note interne..."
                            className="flex-1 min-w-[130px] rounded-lg border border-slate-300 px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busyId === don.id}
                            onClick={() => void handleSaveNotes(don)}
                            className="px-2.5 py-1 rounded-lg bg-[#0E7C86] text-white text-[11px] font-bold cursor-pointer"
                          >
                            Sauver
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingNotesId(null)}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-600 space-y-0.5">
                          <div>{don.notes || <span className="text-slate-400">Aucune note</span>}</div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNotesId(don.id);
                              setNotesDraft(don.notes || '');
                            }}
                            className="text-[#0E7C86] font-semibold hover:underline cursor-pointer"
                          >
                            {don.notes ? 'Modifier' : 'Ajouter une note'}
                          </button>
                        </div>
                      )}
                    </td>

                    <td className="px-3 py-2.5 border-t border-slate-200 text-center whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === don.id}
                          onClick={() => void handleToggleStatus(don)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                            don.status === 'RECEIVED'
                              ? 'border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900'
                              : 'bg-[#0E7C86] hover:bg-[#0A6B74] text-white'
                          }`}
                        >
                          {don.status === 'RECEIVED' ? 'Replacer en promesse' : 'Marquer encaissé'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === don.id}
                          onClick={() => void handleDelete(don)}
                          aria-label={`Supprimer le don de ${don.donor_name}`}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
