import React, { useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AdminCmsManager } from './AdminCmsManager';
import {
  Users,
  LayoutGrid,
  Mail,
  Briefcase,
  BookOpen,
  Wallet,
  Search,
  Trash2,
  CheckCircle2,
  XCircle,
  Power,
  PlusCircle,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

type AdminSection = 'users' | 'cms' | 'contacts' | 'applications' | 'subjects' | 'finance';

const ROLE_OPTIONS = [
  { value: 'PARENT', label: "Parent d'élève" },
  { value: 'TEACHER', label: 'Enseignant / École' },
  { value: 'VOLUNTEER', label: 'Bénévole' },
  { value: 'COORDINATOR', label: 'Coordinateur' },
  { value: 'SAFEGUARDING_OFFICER', label: 'Référent Protection' },
  { value: 'FINANCIAL_OFFICER', label: 'Responsable Financier' },
  { value: 'ADMIN', label: 'Administrateur' },
  { value: 'TECH', label: 'Équipe Technique' },
];

export const AdminControlCenter: React.FC<{ onSubjectsChanged?: () => void }> = ({ onSubjectsChanged }) => {
  const { user: currentUser } = useAuth();
  const isFullAdmin =
    currentUser?.role === 'TECH' ||
    currentUser?.role === 'ADMIN' ||
    Boolean(currentUser?.is_staff) ||
    Boolean(currentUser?.is_superuser);

  const [section, setSection] = useState<AdminSection>(isFullAdmin ? 'users' : 'cms');

  // Utilisateurs
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Contacts
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactFilter, setContactFilter] = useState<'ALL' | 'OPEN' | 'DONE'>('ALL');
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Candidatures aux missions
  const [applications, setApplications] = useState<any[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  // Matières
  const [subjects, setSubjects] = useState<any[]>([]);
  const [newSubject, setNewSubject] = useState({ name: '', category: 'Général' });

  // Finances
  const [donations, setDonations] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [financeTab, setFinanceTab] = useState<'donations' | 'expenses' | 'campaigns'>('donations');
  const [newDonation, setNewDonation] = useState({
    donor_name: '',
    donor_email: '',
    amount: '',
    currency: 'EUR',
    allocation: 'Soutien scolaire général',
    payment_method: 'Virement bancaire',
    status: 'RECEIVED',
    received_at: new Date().toISOString().slice(0, 10),
  });
  const [newExpense, setNewExpense] = useState({
    title: '',
    category: 'PEDAGOGY',
    amount: '',
    currency: 'EUR',
    spent_at: new Date().toISOString().slice(0, 10),
    receipt_reference: '',
    is_publicly_auditable: true,
  });
  const [newCampaign, setNewCampaign] = useState({
    title: '',
    description: '',
    target_amount_eur: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
    is_active: true,
  });

  const loadSection = async (target: AdminSection = section) => {
    if (target === 'users' && isFullAdmin) {
      setLoadingUsers(true);
      try {
        const res = await apiClient.get('/auth/users/manage/');
        setUsers(extractResults(res.data));
      } catch {
        setUsers([]);
      } finally {
        setLoadingUsers(false);
      }
    } else if (target === 'contacts') {
      setLoadingContacts(true);
      try {
        const res = await apiClient.get('/cms/contacts/manage/');
        setContacts(extractResults(res.data));
      } catch {
        setContacts([]);
      } finally {
        setLoadingContacts(false);
      }
    } else if (target === 'applications') {
      setLoadingApps(true);
      try {
        const res = await apiClient.get('/volunteering/applications/');
        setApplications(extractResults(res.data));
      } catch {
        setApplications([]);
      } finally {
        setLoadingApps(false);
      }
    } else if (target === 'subjects') {
      try {
        const res = await apiClient.get('/pedagogy/subjects/?include_inactive=1');
        setSubjects(extractResults(res.data));
      } catch {
        setSubjects([]);
      }
    } else if (target === 'finance') {
      try {
        const [donRes, expRes, campRes] = await Promise.all([
          apiClient.get('/finance/donations/').catch(() => ({ data: [] })),
          apiClient.get('/finance/expenses/').catch(() => ({ data: [] })),
          apiClient.get('/finance/campaigns/?include_inactive=1').catch(() => ({ data: [] })),
        ]);
        setDonations(extractResults(donRes.data));
        setExpenses(extractResults(expRes.data));
        setCampaigns(extractResults(campRes.data));
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    void loadSection(section);
  }, [section]);

  // ── Actions Utilisateurs ──
  const patchUser = async (userId: number, patch: Record<string, any>) => {
    try {
      const res = await apiClient.patch(`/auth/users/manage/${userId}/`, patch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? res.data : u)));
    } catch (err: any) {
      alert(formatApiError(err, "Impossible de modifier cet utilisateur."));
    }
  };

  const deleteUser = async (u: any) => {
    if (!window.confirm(`Supprimer définitivement le compte « ${u.email} » ?`)) return;
    try {
      await apiClient.delete(`/auth/users/manage/${u.id}/`);
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
    } catch (err: any) {
      alert(formatApiError(err, "Impossible de supprimer ce compte."));
    }
  };

  // ── Actions Contacts ──
  const toggleContactAddressed = async (msg: any) => {
    try {
      const res = await apiClient.patch(`/cms/contacts/manage/${msg.id}/`, {
        is_addressed: !msg.is_addressed,
      });
      setContacts((prev) => prev.map((c) => (c.id === msg.id ? res.data : c)));
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors de la mise à jour du message.'));
    }
  };

  const deleteContact = async (msg: any) => {
    if (!window.confirm(`Supprimer le message de « ${msg.name} » ?`)) return;
    try {
      await apiClient.delete(`/cms/contacts/manage/${msg.id}/`);
      setContacts((prev) => prev.filter((c) => c.id !== msg.id));
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors de la suppression.'));
    }
  };

  // ── Actions Candidatures Missions ──
  const updateApplicationStatus = async (app: any, statusVal: 'ACCEPTED' | 'DECLINED') => {
    try {
      const res = await apiClient.patch(`/volunteering/applications/${app.id}/`, {
        status: statusVal,
      });
      setApplications((prev) => prev.map((a) => (a.id === app.id ? res.data : a)));
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors de la mise à jour de la candidature.'));
    }
  };

  const deleteApplication = async (app: any) => {
    if (!window.confirm('Supprimer cette candidature ?')) return;
    try {
      await apiClient.delete(`/volunteering/applications/${app.id}/`);
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors de la suppression.'));
    }
  };

  // ── Actions Matières ──
  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.name.trim()) return;
    try {
      const res = await apiClient.post('/pedagogy/subjects/', newSubject);
      setSubjects((prev) => [...prev, res.data]);
      setNewSubject({ name: '', category: 'Général' });
      onSubjectsChanged?.();
    } catch (err) {
      alert(formatApiError(err, 'Impossible de créer cette matière (vérifiez si elle existe déjà).'));
    }
  };

  const toggleSubjectActive = async (subj: any) => {
    try {
      const res = await apiClient.patch(`/pedagogy/subjects/${subj.id}/`, {
        is_active: !subj.is_active,
      });
      setSubjects((prev) => prev.map((s) => (s.id === subj.id ? res.data : s)));
      onSubjectsChanged?.();
    } catch (err) {
      alert(formatApiError(err, 'Erreur lors de la modification.'));
    }
  };

  const deleteSubject = async (subj: any) => {
    if (!window.confirm(`Supprimer la matière « ${subj.name} » ?`)) return;
    try {
      await apiClient.delete(`/pedagogy/subjects/${subj.id}/`);
      setSubjects((prev) => prev.filter((s) => s.id !== subj.id));
      onSubjectsChanged?.();
    } catch (err) {
      alert(formatApiError(err, 'Impossible de supprimer une matière liée à des demandes existantes (désactivez-la plutôt).'));
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const matchText =
      !q ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.first_name || '').toLowerCase().includes(q) ||
      (u.last_name || '').toLowerCase().includes(q) ||
      (u.city || '').toLowerCase().includes(q);
    const matchRole = userRoleFilter === 'ALL' || u.role === userRoleFilter;
    return matchText && matchRole;
  });

  const filteredContacts = contacts.filter((c) => {
    if (contactFilter === 'OPEN') return !c.is_addressed;
    if (contactFilter === 'DONE') return Boolean(c.is_addressed);
    return true;
  });

  const navItems: { id: AdminSection; label: string; icon: React.FC<{ className?: string }>; adminOnly?: boolean }[] = [
    { id: 'users', label: 'Utilisateurs & Rôles', icon: Users, adminOnly: true },
    { id: 'cms', label: 'Contenu du Site (CMS)', icon: LayoutGrid },
    { id: 'contacts', label: 'Boîte Contact', icon: Mail },
    { id: 'applications', label: 'Candidatures Missions', icon: Briefcase },
    { id: 'subjects', label: 'Matières Scolaires', icon: BookOpen },
    { id: 'finance', label: 'Finances & Dons', icon: Wallet, adminOnly: true },
  ];

  return (
    <div className="space-y-6">
      {/* Sous-navigation Administration A → Z */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {navItems
            .filter((item) => !item.adminOnly || isFullAdmin)
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                    section === item.id
                      ? 'bg-[#12355B] text-white shadow'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
        </div>

        <button
          type="button"
          onClick={() => void loadSection(section)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#12355B] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Actualiser
        </button>
      </div>

      {/* 1. UTILISATEURS & RÔLES */}
      {section === 'users' && isFullAdmin && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Rechercher par nom, e-mail ou ville..."
                className="w-full text-xs sm:text-sm pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
              />
            </div>

            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-700 focus:border-[#12355B] focus:outline-none"
            >
              <option value="ALL">Tous les rôles ({users.length})</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {loadingUsers ? (
              <div className="p-10 text-center text-xs text-slate-400">Chargement des utilisateurs...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-100 text-slate-600 text-[11px] uppercase">
                    <tr>
                      <th className="px-4 py-3">Utilisateur</th>
                      <th className="px-4 py-3">Rôle</th>
                      <th className="px-4 py-3">E-mail &amp; Accès</th>
                      <th className="px-4 py-3">Appareils OTP</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredUsers.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      return (
                        <tr key={u.id} className={!u.is_active ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                          <td className="px-4 py-3">
                            <div className="font-bold text-[#12355B]">
                              {u.first_name} {u.last_name}{' '}
                              {u.is_superuser && (
                                <span className="ml-1 px-1.5 py-0.5 rounded bg-[#12355B] text-white text-[10px]">
                                  SUPERUSER
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">{u.email}</div>
                            {u.city && (
                              <div className="text-[11px] text-slate-400">
                                {u.island_display || u.island} • {u.city}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={u.role}
                              disabled={u.is_superuser && !currentUser?.is_superuser}
                              onChange={(e) => void patchUser(u.id, { role: e.target.value })}
                              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-[#12355B]"
                            >
                              {ROLE_OPTIONS.map((r) => (
                                <option key={r.value} value={r.value}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => void patchUser(u.id, { email_verified: !u.email_verified })}
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                                  u.email_verified
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                                title="Cliquer pour valider ou révoquer la confirmation e-mail"
                              >
                                {u.email_verified ? 'E-mail confirmé' : 'E-mail non confirmé'}
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => void patchUser(u.id, { is_active: !u.is_active })}
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                  u.is_active
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {u.is_active ? 'Actif' : 'Suspendu'}
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {u.trusted_devices_count ?? 0} appareil(s)
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              disabled={isSelf || u.is_superuser}
                              onClick={() => void deleteUser(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Supprimer
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. CONTENU DU SITE (CMS) */}
      {section === 'cms' && <AdminCmsManager />}

      {/* 3. BOÎTE CONTACT */}
      {section === 'contacts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <h3 className="font-bold text-sm sm:text-base text-[#12355B] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#C97A00]" />
              Messages reçus depuis la page Contact ({contacts.length})
            </h3>
            <div className="flex gap-1.5">
              {(['ALL', 'OPEN', 'DONE'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setContactFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    contactFilter === f
                      ? 'bg-[#12355B] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f === 'ALL' ? 'Tous' : f === 'OPEN' ? 'À traiter' : 'Traités'}
                </button>
              ))}
            </div>
          </div>

          {loadingContacts ? (
            <div className="bg-white rounded-2xl border p-8 text-center text-xs text-slate-400">
              Chargement des messages...
            </div>
          ) : filteredContacts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              Aucun message dans cette vue.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredContacts.map((msg) => (
                <div
                  key={msg.id}
                  className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs space-y-2 ${
                    msg.is_addressed ? 'border-slate-200 opacity-75' : 'border-amber-300 bg-amber-50/20'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mr-2 ${
                          msg.is_addressed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {msg.is_addressed ? 'Traité' : 'Nouveau'}
                      </span>
                      <span className="font-bold text-sm text-[#12355B]">{msg.subject}</span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(msg.created_at).toLocaleString('fr-FR')}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 whitespace-pre-line">{msg.message}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                    <div className="text-slate-600">
                      <strong>{msg.name}</strong> •{' '}
                      <a href={`mailto:${msg.email}?subject=Re: ${encodeURIComponent(msg.subject)}`} className="text-[#12355B] underline font-semibold">
                        {msg.email}
                      </a>
                      {msg.phone && ` • ${msg.phone}`}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleContactAddressed(msg)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#12355B]/10 hover:bg-[#12355B]/20 text-[#12355B] text-xs font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {msg.is_addressed ? 'Rouvrir' : 'Marquer traité'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteContact(msg)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Supprimer
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. CANDIDATURES AUX MISSIONS */}
      {section === 'applications' && (
        <div className="space-y-3">
          {loadingApps ? (
            <div className="bg-white rounded-2xl border p-8 text-center text-xs text-slate-400">
              Chargement des candidatures...
            </div>
          ) : applications.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              Aucune candidature sur les missions publiques pour le moment.
            </div>
          ) : (
            applications.map((app) => (
              <div
                key={app.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        app.status === 'ACCEPTED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : app.status === 'DECLINED'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {app.status_display || app.status}
                    </span>
                    <span className="text-xs font-bold text-[#12355B]">{app.mission_title}</span>
                  </div>
                  <div className="text-xs text-slate-700">
                    <strong>{app.volunteer_name || app.volunteer_first_name}</strong> ({app.volunteer_email})
                  </div>
                  <p className="text-xs text-slate-600">{app.motivation}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {app.status !== 'ACCEPTED' && (
                    <button
                      type="button"
                      onClick={() => void updateApplicationStatus(app, 'ACCEPTED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Retenir
                    </button>
                  )}
                  {app.status !== 'DECLINED' && (
                    <button
                      type="button"
                      onClick={() => void updateApplicationStatus(app, 'DECLINED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Refuser
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteApplication(app)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Supprimer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 5. MATIÈRES SCOLAIRES */}
      {section === 'subjects' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddSubject}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-700 mb-1">Nouvelle matière *</label>
              <input
                type="text"
                required
                placeholder="Ex: Économie, Informatique..."
                value={newSubject.name}
                onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                className="w-full text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
              />
            </div>
            <div className="sm:w-48">
              <label className="block text-xs font-bold text-slate-700 mb-1">Catégorie</label>
              <input
                type="text"
                value={newSubject.category}
                onChange={(e) => setNewSubject({ ...newSubject, category: e.target.value })}
                className="w-full text-xs sm:text-sm px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs font-bold cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Ajouter
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {subjects.map((s) => (
              <div
                key={s.id}
                className={`bg-white rounded-2xl border p-4 shadow-xs flex items-center justify-between gap-2 ${
                  s.is_active ? 'border-slate-200' : 'border-amber-200 bg-amber-50/30 opacity-75'
                }`}
              >
                <div>
                  <div className="font-bold text-sm text-[#12355B]">{s.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {s.category} • {s.is_active ? 'Active' : 'Désactivée'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleSubjectActive(s)}
                    className={`p-2 rounded-lg text-xs font-bold cursor-pointer ${
                      s.is_active ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'
                    }`}
                    title={s.is_active ? 'Désactiver' : 'Activer'}
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSubject(s)}
                    className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                    title="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. FINANCES & TRANSPARENCE */}
      {section === 'finance' && isFullAdmin && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
            <button
              type="button"
              onClick={() => setFinanceTab('donations')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                financeTab === 'donations' ? 'bg-[#12355B] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Dons reçus / promesses ({donations.length})
            </button>
            <button
              type="button"
              onClick={() => setFinanceTab('expenses')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                financeTab === 'expenses' ? 'bg-[#12355B] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Dépenses ({expenses.length})
            </button>
            <button
              type="button"
              onClick={() => setFinanceTab('campaigns')}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                financeTab === 'campaigns' ? 'bg-[#12355B] text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Campagnes de collecte ({campaigns.length})
            </button>
          </div>

          {financeTab === 'donations' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiClient.post('/finance/donations/', newDonation);
                    setDonations((prev) => [res.data, ...prev]);
                    setNewDonation({ ...newDonation, donor_name: '', donor_email: '', amount: '' });
                  } catch {
                    alert("Erreur lors de l'ajout du don.");
                  }
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="Nom donateur"
                  value={newDonation.donor_name}
                  onChange={(e) => setNewDonation({ ...newDonation, donor_name: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <input
                  type="number"
                  required
                  step="0.01"
                  placeholder="Montant"
                  value={newDonation.amount}
                  onChange={(e) => setNewDonation({ ...newDonation, amount: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <select
                  value={newDonation.currency}
                  onChange={(e) => setNewDonation({ ...newDonation, currency: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                >
                  <option value="EUR">EUR (€)</option>
                  <option value="KMF">KMF</option>
                </select>
                <input
                  type="date"
                  required
                  value={newDonation.received_at}
                  onChange={(e) => setNewDonation({ ...newDonation, received_at: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold cursor-pointer"
                >
                  + Enregistrer don
                </button>
              </form>

              <div className="space-y-2">
                {donations.map((d) => (
                  <div
                    key={d.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#12355B]">
                        {d.donor_name} — {d.amount} {d.currency}
                      </div>
                      <div className="text-xs text-slate-500">
                        {d.allocation} • {d.received_at} • {d.status_display || d.status}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = d.status === 'RECEIVED' ? 'PLEDGED' : 'RECEIVED';
                          const res = await apiClient.patch(`/finance/donations/${d.id}/`, { status: nextStatus });
                          setDonations((prev) => prev.map((x) => (x.id === d.id ? res.data : x)));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          d.status === 'RECEIVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                        {d.status === 'RECEIVED' ? 'Encaissé' : 'Valider encaissement'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm('Supprimer ce don ?')) return;
                          await apiClient.delete(`/finance/donations/${d.id}/`);
                          setDonations((prev) => prev.filter((x) => x.id !== d.id));
                        }}
                        className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {financeTab === 'expenses' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiClient.post('/finance/expenses/', newExpense);
                    setExpenses((prev) => [res.data, ...prev]);
                    setNewExpense({ ...newExpense, title: '', amount: '', receipt_reference: '' });
                  } catch {
                    alert("Erreur lors de l'ajout de la dépense.");
                  }
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="Objet de la dépense"
                  value={newExpense.title}
                  onChange={(e) => setNewExpense({ ...newExpense, title: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <select
                  value={newExpense.category}
                  onChange={(e) => setNewExpense({ ...newExpense, category: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                >
                  <option value="PEDAGOGY">Fournitures / Manuels</option>
                  <option value="CONNECTIVITY">Connectivité</option>
                  <option value="DIGITAL_TOOLS">Hébergement / Outils</option>
                  <option value="LOCAL_LOGISTICS">Logistique locale</option>
                  <option value="TRAINING">Formation bénévoles</option>
                  <option value="OTHER">Autres frais</option>
                </select>
                <input
                  type="number"
                  required
                  step="0.01"
                  placeholder="Montant (€)"
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <input
                  type="date"
                  required
                  value={newExpense.spent_at}
                  onChange={(e) => setNewExpense({ ...newExpense, spent_at: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold cursor-pointer"
                >
                  + Ajouter dépense
                </button>
              </form>

              <div className="space-y-2">
                {expenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#12355B]">
                        {ex.title} — {ex.amount} {ex.currency}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ex.category_display || ex.category} • {ex.spent_at}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm('Supprimer cette dépense ?')) return;
                        await apiClient.delete(`/finance/expenses/${ex.id}/`);
                        setExpenses((prev) => prev.filter((x) => x.id !== ex.id));
                      }}
                      className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {financeTab === 'campaigns' && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await apiClient.post('/finance/campaigns/', newCampaign);
                    setCampaigns((prev) => [res.data, ...prev]);
                    setNewCampaign({ ...newCampaign, title: '', description: '', target_amount_eur: '' });
                  } catch {
                    alert("Erreur lors de la création de la campagne.");
                  }
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <input
                  type="text"
                  required
                  placeholder="Titre de la campagne"
                  value={newCampaign.title}
                  onChange={(e) => setNewCampaign({ ...newCampaign, title: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <input
                  type="number"
                  required
                  placeholder="Objectif (€)"
                  value={newCampaign.target_amount_eur}
                  onChange={(e) => setNewCampaign({ ...newCampaign, target_amount_eur: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <input
                  type="text"
                  required
                  placeholder="Description courte"
                  value={newCampaign.description}
                  onChange={(e) => setNewCampaign({ ...newCampaign, description: e.target.value })}
                  className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold cursor-pointer"
                >
                  + Créer campagne
                </button>
              </form>

              <div className="space-y-2">
                {campaigns.map((camp) => (
                  <div
                    key={camp.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#12355B]">
                        {camp.title} (Objectif : {camp.target_amount_eur} €)
                      </div>
                      <div className="text-xs text-slate-500">{camp.description}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await apiClient.patch(`/finance/campaigns/${camp.id}/`, {
                            is_active: !camp.is_active,
                          });
                          setCampaigns((prev) => prev.map((x) => (x.id === camp.id ? res.data : x)));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          camp.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {camp.is_active ? 'Active' : 'Inactive'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm('Supprimer cette campagne ?')) return;
                          await apiClient.delete(`/finance/campaigns/${camp.id}/`);
                          setCampaigns((prev) => prev.filter((x) => x.id !== camp.id));
                        }}
                        className="p-2 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
