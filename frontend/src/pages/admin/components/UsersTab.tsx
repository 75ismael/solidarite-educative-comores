import React, { useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import { UserGender, UserRole } from '../../../types';
import { AdminUser } from '../adminTypes';
import { resolveUserAvatar } from '../../../utils/avatar';
import { CheckCircle2, RefreshCw, Search, Shield, Trash2, Users, XCircle } from 'lucide-react';

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'PARENT', label: 'Parent / Représentant légal' },
  { value: 'TEACHER', label: 'Enseignant / Référent' },
  { value: 'STUDENT', label: 'Élève' },
  { value: 'VOLUNTEER', label: 'Bénévole / Mentor' },
  { value: 'COORDINATOR', label: 'Coordinateur' },
  { value: 'CITY_MANAGER', label: 'Responsable bureau municipal' },
  { value: 'ISLAND_MANAGER', label: 'Responsable bureau insulaire' },
  { value: 'SAFEGUARDING_OFFICER', label: 'Protection des mineurs' },
  { value: 'FINANCIAL_OFFICER', label: 'Responsable financier' },
  { value: 'TECH', label: 'Équipe Technique' },
  { value: 'ADMIN', label: 'Administrateur national' },
  { value: 'VISITOR', label: 'Visiteur' },
];

const GENDER_OPTIONS: { value: UserGender; label: string }[] = [
  { value: 'FEMALE', label: 'Femme' },
  { value: 'MALE', label: 'Homme' },
  { value: 'UNSPECIFIED', label: 'Non précisé' },
];

export const UsersTab: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE' | 'UNVERIFIED' | 'MEMBERS'>('ALL');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<AdminUser[]>('/auth/users/manage/');
      setUsers(extractResults<AdminUser>(res.data));
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Erreur lors du chargement des comptes.') });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchUsers();
  }, []);

  const updateUser = async (target: AdminUser, patch: Partial<AdminUser>) => {
    setBusyId(target.id);
    setFeedback(null);
    try {
      const res = await apiClient.patch<AdminUser>(`/auth/users/manage/${target.id}/`, patch);
      setUsers((prev) => prev.map((u) => (u.id === target.id ? res.data : u)));
      setFeedback({ ok: true, text: `Compte ${target.email} mis à jour.` });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Modification impossible.') });
    } finally {
      setBusyId(null);
    }
  };

  const deleteUser = async (target: AdminUser) => {
    if (!window.confirm(`Supprimer définitivement le compte ${target.email} ?`)) return;
    setBusyId(target.id);
    setFeedback(null);
    try {
      await apiClient.delete(`/auth/users/manage/${target.id}/`);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setFeedback({ ok: true, text: `Compte ${target.email} supprimé.` });
    } catch (err) {
      setFeedback({ ok: false, text: formatApiError(err, 'Suppression impossible.') });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    if (statusFilter === 'ACTIVE' && !u.is_active) return false;
    if (statusFilter === 'INACTIVE' && u.is_active) return false;
    if (statusFilter === 'UNVERIFIED' && u.is_verified) return false;
    if (statusFilter === 'MEMBERS' && !u.is_association_member) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${u.first_name} ${u.last_name} ${u.email} ${u.city} ${u.island_display}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-bold text-[#12355B]">
              Gestion des Utilisateurs &amp; Rôles ({filtered.length} / {users.length})
            </h3>
            <p className="text-xs text-slate-500">
              Attribution des rôles, activation des comptes, vérification e-mail et charte éthique
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchUsers()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-[#12355B] transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Rechercher nom, e-mail, ville..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs text-[#12355B]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
        >
          <option value="ALL">Tous les rôles</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white"
        >
          <option value="ALL">Tous les statuts</option>
          <option value="ACTIVE">Comptes actifs</option>
          <option value="INACTIVE">Comptes suspendus</option>
          <option value="UNVERIFIED">Profils non vérifiés</option>
          <option value="MEMBERS">Membres adhérents (Bureau)</option>
        </select>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            feedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tableau structuré en lignes et colonnes */}
      <div className="w-full rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full table-auto min-w-[1120px] border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#12355B] text-white text-[11px] font-bold uppercase tracking-wider">
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center w-12">
                  ID
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Utilisateur
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Adresse e-mail
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Rôle
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Civilité
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15">
                  Localisation
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center">
                  Compte
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center">
                  Profil
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center">
                  E-mail vérifié
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center">
                  Bureau / Adhérent
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 text-center">
                  Guichet Familles
                </th>
                <th scope="col" className="px-3 py-3 border-r border-white/15 whitespace-nowrap">
                  Dernière connexion
                </th>
                <th scope="col" className="px-3 py-3 text-center">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && users.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="px-4 py-8 text-center text-slate-500 border-t border-slate-200 bg-white"
                  >
                    Chargement des comptes utilisateurs...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="px-4 py-8 text-center text-slate-500 border-t border-slate-200 bg-white"
                  >
                    Aucun utilisateur ne correspond aux filtres sélectionnés.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const lockedSuper = u.is_superuser && !currentUser?.is_superuser;
                  const disabled = busyId === u.id || lockedSuper;
                  const fullName =
                    u.first_name || u.last_name
                      ? `${u.first_name} ${u.last_name}`.trim()
                      : u.username;

                  return (
                    <tr
                      key={u.id}
                      className="odd:bg-white even:bg-slate-50/70 hover:bg-[#EAF7F8]/45 transition-colors"
                    >
                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center font-mono text-[11px] font-semibold text-slate-500">
                        #{u.id}
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200">
                        <div className="flex items-center gap-2.5 min-w-[160px]">
                          <img
                            src={resolveUserAvatar(u)}
                            alt={fullName}
                            className="w-8 h-8 rounded-full object-cover object-top border border-slate-200 shrink-0 bg-white"
                          />
                          <div className="font-bold text-[#12355B] flex items-center gap-1.5">
                            <span>{fullName}</span>
                            {u.is_superuser && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold shrink-0">
                                <Shield className="w-2.5 h-2.5" />
                                SU
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-600 whitespace-nowrap">
                        {u.email}
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200">
                        <select
                          disabled={disabled}
                          aria-label={`Rôle de ${u.email}`}
                          value={u.role}
                          onChange={(e) => void updateUser(u, { role: e.target.value as UserRole })}
                          className="w-full min-w-[155px] rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-[#12355B] bg-white disabled:opacity-50"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200">
                        <select
                          disabled={disabled}
                          aria-label={`Profil standard de ${u.email}`}
                          value={u.gender || 'UNSPECIFIED'}
                          onChange={(e) => void updateUser(u, { gender: e.target.value as UserGender })}
                          className="w-full min-w-[105px] rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 bg-white disabled:opacity-50"
                        >
                          {GENDER_OPTIONS.map((g) => (
                            <option key={g.value} value={g.value}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-600 whitespace-nowrap">
                        <div className="font-medium text-[#12355B]">{u.island_display}</div>
                        {u.city && <div className="text-[11px] text-slate-400">{u.city}</div>}
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => void updateUser(u, { is_active: !u.is_active })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {u.is_active ? 'Actif' : 'Suspendu'}
                        </button>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => void updateUser(u, { is_verified: !u.is_verified })}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                            u.is_verified
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {u.is_verified ? 'Vérifié' : 'Non vérifié'}
                        </button>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => void updateUser(u, { email_verified: !u.email_verified })}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                            u.email_verified
                              ? 'bg-teal-50 text-teal-700 border-teal-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {u.email_verified ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {u.email_verified ? 'Oui' : 'Non'}
                        </button>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            void updateUser(u, { is_association_member: !u.is_association_member })
                          }
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                            u.is_association_member
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                          }`}
                        >
                          {u.is_association_member ? 'Adhérent' : 'Non membre'}
                        </button>
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-center whitespace-nowrap">
                        {u.role === 'COORDINATOR' || u.role === 'ADMIN' || u.role === 'TECH' ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-200">
                            Inclus (rôle)
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              void updateUser(u, { can_register_families: !u.can_register_families })
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer disabled:opacity-50 ${
                              u.can_register_families
                                ? 'bg-teal-50 text-teal-800 border-teal-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {u.can_register_families ? 'Autorisé' : 'Non autorisé'}
                          </button>
                        )}
                      </td>

                      <td className="px-3 py-2.5 border-t border-r border-slate-200 text-slate-500 whitespace-nowrap">
                        {u.last_login
                          ? new Date(u.last_login).toLocaleDateString('fr-FR')
                          : 'Jamais'}
                      </td>

                      <td className="px-3 py-2.5 border-t border-slate-200 text-center">
                        <button
                          type="button"
                          disabled={disabled || isSelf}
                          onClick={() => void deleteUser(u)}
                          title={isSelf ? 'Compte connecté' : 'Supprimer ce compte'}
                          aria-label={`Supprimer ${u.email}`}
                          className="inline-flex items-center justify-center p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
