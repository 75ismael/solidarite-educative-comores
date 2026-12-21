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
  { value: 'VOLUNTEER', label: 'Bénévole' },
  { value: 'COORDINATOR', label: 'Coordinateur' },
  { value: 'SAFEGUARDING_OFFICER', label: 'Protection des mineurs' },
  { value: 'FINANCIAL_OFFICER', label: 'Responsable financier' },
  { value: 'TECH', label: 'Équipe Technique' },
  { value: 'ADMIN', label: 'Administrateur' },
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

      {/* Vue Mobile Cartes */}
      <div className="md:hidden space-y-3">
        {filtered.map((u) => {
          const isSelf = currentUser?.id === u.id;
          const lockedSuper = u.is_superuser && !currentUser?.is_superuser;
          const disabled = busyId === u.id || lockedSuper;
          const fullName =
            u.first_name || u.last_name ? `${u.first_name} ${u.last_name}`.trim() : u.username;

          return (
            <div
              key={u.id}
              className="p-4 rounded-2xl border border-slate-200 bg-[#F7FAFC]/70 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={resolveUserAvatar(u)}
                    alt={fullName}
                    className="w-10 h-10 rounded-full object-cover object-top border border-[#0E7C86] shrink-0 bg-white"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#12355B] flex items-center gap-1.5 truncate">
                      <span className="truncate">{fullName}</span>
                      {u.is_superuser && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold shrink-0">
                          <Shield className="w-2.5 h-2.5" />
                          SU
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{u.email}</div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={disabled || isSelf}
                  onClick={() => void deleteUser(u)}
                  title={isSelf ? 'Compte connecté' : 'Supprimer ce compte'}
                  className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  disabled={disabled}
                  value={u.role}
                  onChange={(e) => void updateUser(u, { role: e.target.value as UserRole })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white disabled:opacity-50"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <select
                  disabled={disabled}
                  value={u.gender || 'UNSPECIFIED'}
                  onChange={(e) => void updateUser(u, { gender: e.target.value as UserGender })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#12355B] bg-white disabled:opacity-50"
                >
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                <span>
                  {u.island_display}
                  {u.city ? ` • ${u.city}` : ''}
                </span>
                <span>
                  Connexion : {u.last_login ? new Date(u.last_login).toLocaleDateString('fr-FR') : 'Jamais'}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200/70">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void updateUser(u, { is_active: !u.is_active })}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    u.is_active
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  {u.is_active ? 'Actif' : 'Suspendu'}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void updateUser(u, { is_verified: !u.is_verified })}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    u.is_verified
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                >
                  {u.is_verified ? 'Profil vérifié' : 'Non vérifié'}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void updateUser(u, { email_verified: !u.email_verified })}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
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
                  E-mail
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void updateUser(u, { is_association_member: !u.is_association_member })}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    u.is_association_member
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200'
                  }`}
                >
                  {u.is_association_member ? 'Membre adhérent' : 'Non membre'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Vue Desktop Tableau */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
              <th className="py-2.5 pr-3">Utilisateur</th>
              <th className="py-2.5 pr-3">Rôle</th>
              <th className="py-2.5 pr-3">Localisation</th>
              <th className="py-2.5 pr-3">Validations</th>
              <th className="py-2.5 pr-3">Dernière connexion</th>
              <th className="py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => {
              const isSelf = currentUser?.id === u.id;
              const lockedSuper = u.is_superuser && !currentUser?.is_superuser;
              const disabled = busyId === u.id || lockedSuper;

              return (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolveUserAvatar(u)}
                        alt={u.first_name || u.username}
                        className="w-8 h-8 rounded-full object-cover object-top border border-slate-200 shrink-0 bg-white"
                      />
                      <div>
                        <div className="font-bold text-[#12355B] flex items-center gap-1.5">
                          <span>
                            {u.first_name || u.last_name ? `${u.first_name} ${u.last_name}`.trim() : u.username}
                          </span>
                          {u.is_superuser && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                              <Shield className="w-2.5 h-2.5" />
                              SU
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500">{u.email}</div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 pr-3 space-y-1.5">
                    <select
                      disabled={disabled}
                      value={u.role}
                      onChange={(e) => void updateUser(u, { role: e.target.value as UserRole })}
                      className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-[#12355B] bg-white disabled:opacity-50 block"
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <select
                      disabled={disabled}
                      aria-label={`Profil standard de ${u.email}`}
                      value={u.gender || 'UNSPECIFIED'}
                      onChange={(e) => void updateUser(u, { gender: e.target.value as UserGender })}
                      className="rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 bg-slate-50 disabled:opacity-50 block"
                    >
                      {GENDER_OPTIONS.map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="py-3 pr-3 text-slate-600">
                    <div>{u.island_display}</div>
                    {u.city && <div className="text-[11px] text-slate-400">{u.city}</div>}
                  </td>

                  <td className="py-3 pr-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void updateUser(u, { is_active: !u.is_active })}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {u.is_active ? 'Actif' : 'Suspendu'}
                      </button>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void updateUser(u, { is_verified: !u.is_verified })}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.is_verified
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {u.is_verified ? 'Profil vérifié' : 'Non vérifié'}
                      </button>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void updateUser(u, { email_verified: !u.email_verified })}
                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.email_verified
                            ? 'bg-teal-50 text-teal-700 border-teal-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {u.email_verified ? (
                          <CheckCircle2 className="w-2.5 h-2.5" />
                        ) : (
                          <XCircle className="w-2.5 h-2.5" />
                        )}
                        E-mail
                      </button>

                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => void updateUser(u, { is_association_member: !u.is_association_member })}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          u.is_association_member
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        {u.is_association_member ? 'Membre adhérent' : 'Non membre'}
                      </button>
                    </div>
                  </td>

                  <td className="py-3 pr-3 text-slate-500 whitespace-nowrap">
                    {u.last_login ? new Date(u.last_login).toLocaleDateString('fr-FR') : 'Jamais'}
                  </td>

                  <td className="py-3 text-right">
                    <button
                      type="button"
                      disabled={disabled || isSelf}
                      onClick={() => void deleteUser(u)}
                      title={isSelf ? 'Compte connecté' : 'Supprimer ce compte'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
