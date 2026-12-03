import React, { useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { SupportRequest, Pairing, VolunteerProfile, Alert, Subject, Article, PublicMission } from '../../types';
import { LiaisonNotebookModal } from '../../components/LiaisonNotebookModal';
import { AdminControlCenter } from '../../components/admin/AdminControlCenter';
import {
  Users,
  HeartHandshake,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  PlusCircle,
  Clock,
  MapPin,
  MessageSquare,
  XCircle,
  FileText,
  Filter,
  UserCheck,
  RefreshCw,
  Search,
  SlidersHorizontal,
  GraduationCap,
  Briefcase,
  AlertCircle,
  ArrowRight,
  Wrench,
  Newspaper,
  Eye,
  EyeOff,
  Trash2,
  Edit3,
  Power,
  Globe,
  LayoutDashboard,
  Bell,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Settings,
  X,
} from 'lucide-react';

interface Suggestion {
  volunteer_id: number;
  volunteer_name: string;
  volunteer_email: string;
  island: string;
  score: number;
  reasons: string[];
  availabilities: string;
}

export const CoordinatorDashboard: React.FC = () => {
  const { user } = useAuth();
  const isTechTeam =
    user?.role === 'TECH' ||
    user?.role === 'ADMIN' ||
    Boolean(user?.is_staff) ||
    Boolean(user?.is_superuser);
  const [activeTab, setActiveTab] = useState<'overview' | 'requests' | 'volunteers' | 'pairings' | 'alerts' | 'publications' | 'admin'>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [pairings, setPairings] = useState<Pairing[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [volunteerProfiles, setVolunteerProfiles] = useState<VolunteerProfile[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [missions, setMissions] = useState<PublicMission[]>([]);
  const [pubSection, setPubSection] = useState<'articles' | 'missions'>('articles');
  const [showArticleModal, setShowArticleModal] = useState(false);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [savingArticle, setSavingArticle] = useState(false);
  const [articleForm, setArticleForm] = useState({
    title: '',
    category: 'NEWS' as 'NEWS' | 'PEDAGOGY' | 'COMMUNITY',
    excerpt: '',
    content: '',
    image_url: '',
    author_name: 'Équipe JeMentore',
    is_published: true,
  });
  const [loading, setLoading] = useState(true);

  // Matching Modal
  const [activeRequest, setActiveRequest] = useState<SupportRequest | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [matchingSuccess, setMatchingSuccess] = useState(false);

  // Carnet de liaison Modal
  const [selectedPairingForNotes, setSelectedPairingForNotes] = useState<Pairing | null>(null);

  // Modal Réassigner / Transférer un binôme
  const [reassignPairing, setReassignPairing] = useState<Pairing | null>(null);
  const [reassignForm, setReassignForm] = useState({
    new_volunteer_id: 0,
    reason: '',
    weekly_frequency: '',
  });
  const [submittingReassign, setSubmittingReassign] = useState(false);
  const [reassignSuccess, setReassignSuccess] = useState(false);
  const [reassignError, setReassignError] = useState('');

  // Modal Publier Mission Publique (F04)
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [submittingMission, setSubmittingMission] = useState(false);
  const [missionForm, setMissionForm] = useState({
    title: '',
    subject: 0,
    school_level: 'Collège (3ème)',
    island: 'Grande Comore (Ngazidja)',
    city: 'Moroni',
    format: 'REMOTE',
    description: '',
    expected_commitment: '1h30 par semaine',
    deadline: '',
  });

  // Filtres Tab 1 (Demandes d'élèves & statuts)
  const [requestFilterTab, setRequestFilterTab] = useState<'all' | 'unmatched' | 'matched' | 'reassignment'>('all');
  const [requestSearch, setRequestSearch] = useState('');
  const [requestSubjectFilter, setRequestSubjectFilter] = useState<string>('ALL');
  const [requestIslandFilter, setRequestIslandFilter] = useState<string>('ALL');
  const [requestLevelFilter, setRequestLevelFilter] = useState<string>('ALL');

  // Filtres Tab 2 (Vivier Bénévoles & Compétences)
  const [volunteerSearch, setVolunteerSearch] = useState('');
  const [volunteerSubjectFilter, setVolunteerSubjectFilter] = useState<string>('ALL');
  const [volunteerLevelFilter, setVolunteerLevelFilter] = useState<string>('ALL');
  const [volunteerIslandFilter, setVolunteerIslandFilter] = useState<string>('ALL');
  const [volunteerAvailabilityFilter, setVolunteerAvailabilityFilter] = useState<'ALL' | 'AVAILABLE' | 'ASSIGNED'>('ALL');
  const [volunteerStatusFilter, setVolunteerStatusFilter] = useState<'ALL' | 'VERIFIED' | 'PENDING' | 'REJECTED'>('ALL');

  // Mode Maintenance & Sécurité du site
  const [siteStatus, setSiteStatus] = useState({
    maintenance_mode: false,
    maintenance_message:
      "Nous effectuons actuellement une mise à niveau technique de nos serveurs et de nos outils pédagogiques pour vous offrir un service toujours plus fluide et sécurisé.",
    estimated_duration: 'Moins de 30 minutes',
    email_confirmation_expiry_hours: 24,
    otp_expiry_minutes: 10,
  });
  const [showMaintenanceModal, setShowMaintenanceModal] = useState(false);
  const [savingMaintenance, setSavingMaintenance] = useState(false);
  const [maintenanceSavedMsg, setMaintenanceSavedMsg] = useState('');

  const fetchData = async () => {
    try {
      const [reqRes, pairRes, alertRes, volRes, subjRes, artRes, misRes] = await Promise.all([
        apiClient.get<SupportRequest[]>('/pedagogy/requests/'),
        apiClient.get<Pairing[]>('/matching/pairings/'),
        apiClient.get<Alert[]>('/safeguarding/alerts/'),
        apiClient.get<VolunteerProfile[]>('/volunteering/profiles/'),
        apiClient.get<Subject[]>('/pedagogy/subjects/'),
        apiClient.get<Article[]>('/cms/articles/manage/').catch(() => ({ data: [] })),
        apiClient.get<PublicMission[]>('/volunteering/missions/?include_inactive=1').catch(() => ({ data: [] })),
      ]);
      apiClient.get('/cms/status/').then((res) => {
        if (res.data) setSiteStatus(res.data);
      }).catch(() => {});
      setRequests(extractResults<SupportRequest>(reqRes.data));
      setPairings(extractResults<Pairing>(pairRes.data));
      setAlerts(extractResults<Alert>(alertRes.data));
      setVolunteerProfiles(extractResults<VolunteerProfile>(volRes.data));
      setArticles(extractResults<Article>(artRes.data));
      setMissions(extractResults<PublicMission>(misRes.data));
      const subjList = extractResults<Subject>(subjRes.data);
      setSubjects(subjList);
      if (subjList.length > 0) {
        setMissionForm((prev) => ({ ...prev, subject: subjList[0].id }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openMatching = async (req: SupportRequest) => {
    setActiveRequest(req);
    setLoadingSuggestions(true);
    setMatchingSuccess(false);
    try {
      const res = await apiClient.get<{ suggestions: Suggestion[] }>(
        `/matching/suggestions/${req.id}/`
      );
      setSuggestions(res.data?.suggestions || []);
    } catch (err) {
      console.error(err);
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const confirmPairing = async (volunteerId: number) => {
    if (!activeRequest) return;
    try {
      await apiClient.post('/matching/pairings/', {
        student: activeRequest.student,
        volunteer: volunteerId,
        subject: activeRequest.subjects[0],
        support_request: activeRequest.id,
        weekly_frequency: '1 séance de 1h30 par semaine',
      });
      setMatchingSuccess(true);
      fetchData();
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la création du binôme."));
    }
  };

  const handleValidateVolunteer = async (profileId: number, status: 'VERIFIED' | 'REJECTED') => {
    try {
      await apiClient.patch(`/volunteering/profiles/${profileId}/`, {
        verification_status: status,
      });
      setVolunteerProfiles((prev) =>
        prev.map((p) => (p.id === profileId ? { ...p, verification_status: status } : p))
      );
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la mise à jour du profil bénévole."));
    }
  };

  const handleCreateMissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!missionForm.title.trim() || !missionForm.subject) return;

    try {
      setSubmittingMission(true);
      await apiClient.post('/volunteering/missions/', {
        ...missionForm,
        status: 'OPEN',
      });
      setShowMissionModal(false);
      fetchData();
      setMissionForm({
        title: '',
        subject: subjects[0]?.id || 0,
        school_level: 'Collège (3ème)',
        island: 'Grande Comore (Ngazidja)',
        city: 'Moroni',
        format: 'REMOTE',
        description: '',
        expected_commitment: '1h30 par semaine',
        deadline: '',
      });
      alert("Mission d'appel au bénévolat publiée avec succès sur le site public !");
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la publication de la mission."));
    } finally {
      setSubmittingMission(false);
    }
  };

  const resolveAlert = async (alertId: number) => {
    try {
      await apiClient.patch(`/safeguarding/alerts/${alertId}/`, {
        is_resolved: true,
        resolution_notes: "Traité et régularisé par la coordination.",
      });
      fetchData();
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la résolution de l'alerte."));
    }
  };

  // Gestion CMS : Articles & Publications
  const openCreateArticle = () => {
    setEditingArticle(null);
    setArticleForm({
      title: '',
      category: 'NEWS',
      excerpt: '',
      content: '',
      image_url: '',
      author_name: user ? `${user.first_name} ${user.last_name}`.trim() || 'Équipe JeMentore' : 'Équipe JeMentore',
      is_published: true,
    });
    setShowArticleModal(true);
  };

  const openEditArticle = (art: Article) => {
    setEditingArticle(art);
    setArticleForm({
      title: art.title,
      category: art.category,
      excerpt: art.excerpt,
      content: art.content,
      image_url: art.image_url || '',
      author_name: art.author_name || 'Équipe JeMentore',
      is_published: Boolean(art.is_published),
    });
    setShowArticleModal(true);
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!articleForm.title.trim() || !articleForm.excerpt.trim() || !articleForm.content.trim()) return;
    setSavingArticle(true);
    try {
      if (editingArticle) {
        const res = await apiClient.patch<Article>(`/cms/articles/manage/${editingArticle.id}/`, articleForm);
        setArticles((prev) => prev.map((a) => (a.id === editingArticle.id ? res.data : a)));
      } else {
        const res = await apiClient.post<Article>('/cms/articles/manage/', articleForm);
        setArticles((prev) => [res.data, ...prev]);
      }
      setShowArticleModal(false);
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de l'enregistrement de la publication."));
    } finally {
      setSavingArticle(false);
    }
  };

  const handleToggleArticlePublished = async (art: Article) => {
    try {
      const res = await apiClient.patch<Article>(`/cms/articles/manage/${art.id}/`, {
        is_published: !art.is_published,
      });
      setArticles((prev) => prev.map((a) => (a.id === art.id ? res.data : a)));
    } catch (err) {
      alert(formatApiError(err, "Erreur lors du changement de statut de l'article."));
    }
  };

  const handleDeleteArticle = async (art: Article) => {
    if (!window.confirm(`Supprimer définitivement la publication « ${art.title} » ?`)) return;
    try {
      await apiClient.delete(`/cms/articles/manage/${art.id}/`);
      setArticles((prev) => prev.filter((a) => a.id !== art.id));
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la suppression de la publication."));
    }
  };

  // Gestion Missions publiques (Activer / Désactiver / Pourvue / Supprimer)
  const handleUpdateMissionStatus = async (mission: PublicMission, nextStatus: 'OPEN' | 'CLOSED' | 'FILLED') => {
    try {
      const res = await apiClient.patch<PublicMission>(`/volunteering/missions/${mission.id}/`, {
        status: nextStatus,
      });
      setMissions((prev) => prev.map((m) => (m.id === mission.id ? res.data : m)));
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la mise à jour du statut de la mission."));
    }
  };

  const handleDeleteMission = async (mission: PublicMission) => {
    if (!window.confirm(`Supprimer définitivement la mission « ${mission.title} » ?`)) return;
    try {
      await apiClient.delete(`/volunteering/missions/${mission.id}/`);
      setMissions((prev) => prev.filter((m) => m.id !== mission.id));
    } catch (err) {
      alert(formatApiError(err, "Erreur lors de la suppression de la mission."));
    }
  };

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignPairing || !reassignForm.new_volunteer_id) return;
    setSubmittingReassign(true);
    setReassignError('');
    try {
      await apiClient.post(`/matching/pairings/${reassignPairing.id}/reassign/`, {
        new_volunteer_id: Number(reassignForm.new_volunteer_id),
        reason: reassignForm.reason,
        weekly_frequency: reassignForm.weekly_frequency,
      });
      setReassignSuccess(true);
      setTimeout(() => {
        setReassignPairing(null);
        setReassignSuccess(false);
        fetchData();
      }, 1400);
    } catch (err: any) {
      setReassignError(err.response?.data?.detail || "Erreur lors de la réattribution du binôme.");
    } finally {
      setSubmittingReassign(false);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-sm text-slate-400">Chargement du tableau de bord...</div>;
  }

  const getPairingForRequest = (req: SupportRequest): Pairing | undefined => {
    return (
      pairings.find((p) => p.support_request === req.id) ||
      pairings.find(
        (p) =>
          p.student === req.student &&
          (p.status === 'ACTIVE' || p.status === 'REASSIGNMENT_REQUESTED')
      )
    );
  };

  const isReassignment = (req: SupportRequest) =>
    req.status === 'REASSIGNMENT_REQUESTED' ||
    getPairingForRequest(req)?.status === 'REASSIGNMENT_REQUESTED';

  const isMatched = (req: SupportRequest) =>
    !isReassignment(req) &&
    (req.status === 'MATCHED' || getPairingForRequest(req)?.status === 'ACTIVE');

  const isUnmatched = (req: SupportRequest) => !isReassignment(req) && !isMatched(req);

  const getVolunteerActivePairings = (userId: number): Pairing[] => {
    return pairings.filter(
      (p) => p.volunteer === userId && (p.status === 'ACTIVE' || p.status === 'REASSIGNMENT_REQUESTED')
    );
  };

  const openReassignForRequest = (req: SupportRequest) => {
    const pairing = getPairingForRequest(req);
    if (pairing) {
      setReassignPairing(pairing);
      setReassignForm({
        new_volunteer_id: 0,
        reason: pairing.change_reason || req.change_reason || '',
        weekly_frequency: pairing.weekly_frequency || '',
      });
      setReassignSuccess(false);
      setReassignError('');
    }
  };

  const countUnmatched = requests.filter(isUnmatched).length;
  const countMatched = requests.filter(isMatched).length;
  const countReassignment = requests.filter(isReassignment).length;

  const pendingRequests = requests.filter((r) => r.status !== 'MATCHED');
  const pendingVolunteers = volunteerProfiles.filter((v) => v.verification_status === 'PENDING');
  const availableVolunteers = volunteerProfiles.filter(
    (v) => v.verification_status === 'VERIFIED' && getVolunteerActivePairings(v.user).length === 0
  );
  const activeAlerts = alerts.filter((a) => !a.is_resolved);

  const filteredRequests = requests.filter((r) => {
    if (requestFilterTab === 'unmatched' && !isUnmatched(r)) return false;
    if (requestFilterTab === 'matched' && !isMatched(r)) return false;
    if (requestFilterTab === 'reassignment' && !isReassignment(r)) return false;

    if (requestSearch.trim()) {
      const q = requestSearch.toLowerCase();
      const code = r.student_details?.anonymous_code?.toLowerCase() || '';
      const name = r.student_details?.first_name?.toLowerCase() || '';
      const city = r.student_details?.city?.toLowerCase() || '';
      if (!code.includes(q) && !name.includes(q) && !city.includes(q)) {
        return false;
      }
    }

    if (requestSubjectFilter !== 'ALL') {
      const hasSubj = r.subjects_details?.some(
        (s) => s.id === Number(requestSubjectFilter) || s.name === requestSubjectFilter
      );
      if (!hasSubj) return false;
    }

    if (requestIslandFilter !== 'ALL') {
      if (r.student_details?.island !== requestIslandFilter) return false;
    }

    if (requestLevelFilter !== 'ALL') {
      if (r.student_details?.school_level !== requestLevelFilter) return false;
    }

    return true;
  });

  const filteredVolunteers = volunteerProfiles.filter((vp) => {
    if (volunteerSearch.trim()) {
      const q = volunteerSearch.toLowerCase();
      const first = vp.user_details?.first_name?.toLowerCase() || '';
      const last = vp.user_details?.last_name?.toLowerCase() || '';
      const email = vp.user_details?.email?.toLowerCase() || '';
      const city = vp.user_details?.city?.toLowerCase() || '';
      const prof = vp.profession_or_studies?.toLowerCase() || '';
      if (
        !first.includes(q) &&
        !last.includes(q) &&
        !email.includes(q) &&
        !city.includes(q) &&
        !prof.includes(q)
      ) {
        return false;
      }
    }

    if (volunteerSubjectFilter !== 'ALL') {
      const teaches = vp.subjects_details?.some(
        (s) => s.id === Number(volunteerSubjectFilter) || s.name === volunteerSubjectFilter
      );
      if (!teaches) return false;
    }

    if (volunteerLevelFilter !== 'ALL') {
      if (vp.levels_can_teach !== 'TOUS' && vp.levels_can_teach !== volunteerLevelFilter) {
        return false;
      }
    }

    if (volunteerIslandFilter !== 'ALL') {
      if (vp.user_details?.island !== volunteerIslandFilter) return false;
    }

    const activeCount = getVolunteerActivePairings(vp.user).length;
    if (volunteerAvailabilityFilter === 'AVAILABLE' && activeCount > 0) return false;
    if (volunteerAvailabilityFilter === 'ASSIGNED' && activeCount === 0) return false;

    if (volunteerStatusFilter !== 'ALL' && vp.verification_status !== volunteerStatusFilter) {
      return false;
    }

    return true;
  });

  const navItems: Array<{
    id: 'overview' | 'requests' | 'volunteers' | 'pairings' | 'alerts' | 'publications';
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'overview', label: "Vue d'ensemble", icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { id: 'requests', label: 'Élèves', icon: <BookOpen className="w-5 h-5 shrink-0" />, badge: countUnmatched + countReassignment },
    { id: 'volunteers', label: 'Bénévoles', icon: <Users className="w-5 h-5 shrink-0" />, badge: pendingVolunteers.length },
    { id: 'pairings', label: 'Binômes', icon: <HeartHandshake className="w-5 h-5 shrink-0" /> },
    { id: 'alerts', label: 'Alertes', icon: <AlertTriangle className="w-5 h-5 shrink-0" />, badge: activeAlerts.length },
    { id: 'publications', label: 'Publications', icon: <Globe className="w-5 h-5 shrink-0" /> },
  ];

  const pageTitles: Record<typeof activeTab, string> = {
    overview: "Vue d'ensemble",
    requests: 'Élèves et demandes de tutorat',
    volunteers: 'Bénévoles',
    pairings: 'Binômes',
    alerts: 'Alertes de suivi',
    publications: 'Publications et missions',
    admin: 'Administration',
  };

  return (
    <div className="bg-[#F6F8FB] min-h-screen pb-24 lg:pb-12 flex">
      {/* Sidebar Desktop / Tablette */}
      <aside
        aria-label="Navigation principale"
        className={`hidden md:flex flex-col bg-white border-r border-slate-200 shrink-0 transition-all duration-200 sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[72px]' : 'w-60'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100">
          {!sidebarCollapsed && (
            <span className="text-sm font-extrabold text-[#14365D] tracking-tight truncate">
              Coordination
            </span>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label={sidebarCollapsed ? 'Déplier le menu' : 'Réduire le menu'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#14365D] transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl font-bold text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#14365D] text-white shadow-sm'
                    : 'text-[#14365D]/80 hover:bg-slate-100 hover:text-[#14365D]'
                } ${sidebarCollapsed ? 'justify-center px-0' : 'justify-between'}`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {item.icon}
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!sidebarCollapsed && item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-extrabold ${
                      isActive ? 'bg-[#D9482B] text-white' : 'bg-[#FEF0EC] text-[#D9482B]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab('admin')}
            title={sidebarCollapsed ? 'Administration' : undefined}
            className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl font-bold text-sm flex items-center gap-3 transition-colors cursor-pointer ${
              activeTab === 'admin'
                ? 'bg-[#14365D] text-white'
                : 'text-[#14365D]/80 hover:bg-slate-100 hover:text-[#14365D]'
            } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
          >
            <Settings className="w-5 h-5 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Administration</span>}
          </button>
        </div>
      </aside>

      {/* Contenu principal (max 1440px) */}
      <div className="flex-1 min-w-0 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Barre supérieure : Fil d'Ariane, Titre, Notifications & Actions */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <nav aria-label="Fil d'Ariane" className="text-xs font-semibold text-slate-500 flex items-center gap-1.5 mb-1">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="hover:text-[#0E7C86] cursor-pointer"
              >
                Tableau de bord
              </button>
              <span>/</span>
              <span className="text-[#14365D]">{pageTitles[activeTab]}</span>
            </nav>
            <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#14365D] leading-tight">
              {pageTitles[activeTab]}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isTechTeam && (
              <button
                type="button"
                onClick={() => setShowMaintenanceModal(true)}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                  siteStatus.maintenance_mode
                    ? 'bg-[#C62828] border-[#C62828] text-white'
                    : 'bg-white border-[#14365D]/30 text-[#14365D] hover:bg-slate-50'
                }`}
              >
                <Wrench className="w-4 h-4" />
                <span>{siteStatus.maintenance_mode ? 'Maintenance ACTIVE' : 'Site en ligne'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              aria-label="Alertes de suivi"
              className="relative min-h-[44px] min-w-[44px] rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#14365D] hover:bg-slate-50 cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {activeAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#D9482B] text-white text-[10px] font-extrabold">
                  {activeAlerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowMissionModal(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D9482B] hover:bg-[#B83B22] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Publier une mission</span>
            </button>
          </div>
        </header>

        {/* Navigation Mobile fixe en bas (5 entrées max + Plus) */}
        <nav
          aria-label="Navigation mobile"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-lg"
        >
          {navItems.slice(0, 4).map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMoreOpen(false);
                }}
                className={`relative min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
                  isActive ? 'text-[#D9482B]' : 'text-[#14365D]/70'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[64px]">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute top-0.5 right-1 px-1.5 rounded-full bg-[#D9482B] text-white text-[10px] font-extrabold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen((v) => !v)}
            className={`min-h-[44px] min-w-[44px] px-2 py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer ${
              ['alerts', 'publications', 'admin'].includes(activeTab) ? 'text-[#D9482B]' : 'text-[#14365D]/70'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>Plus</span>
          </button>
        </nav>

        {mobileMoreOpen && (
          <div className="md:hidden fixed inset-x-0 bottom-16 z-40 bg-white border-t border-slate-200 shadow-xl p-3 space-y-1">
            <div className="flex items-center justify-between px-2 pb-1">
              <span className="text-xs font-bold text-slate-500 uppercase">Autres sections</span>
              <button type="button" onClick={() => setMobileMoreOpen(false)} aria-label="Fermer" className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            {navItems.slice(4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMoreOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-bold text-[#14365D] hover:bg-slate-50"
              >
                <span className="flex items-center gap-3">{item.icon}{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FEF0EC] text-[#D9482B] text-xs font-extrabold">{item.badge}</span>
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setActiveTab('admin');
                setMobileMoreOpen(false);
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-3 text-sm font-bold text-[#14365D] hover:bg-slate-50"
            >
              <Settings className="w-5 h-5" />
              <span>Administration</span>
            </button>
          </div>
        )}

        {/* VUE D'ENSEMBLE */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Bandeau d'alerte prioritaire (visible uniquement s'il y a des éléments à traiter) */}
            {(pendingVolunteers.length > 0 || activeAlerts.length > 0) && (
              <div className="bg-[#FFF7E0] border border-[#FDB52A] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-[#C97A00] shrink-0" />
                  <p className="text-sm font-bold text-[#14365D]">
                    {pendingVolunteers.length > 0
                      ? `${pendingVolunteers.length} bénévole${pendingVolunteers.length > 1 ? 's' : ''} à valider`
                      : `${activeAlerts.length} alerte${activeAlerts.length > 1 ? 's' : ''} de suivi ouverte${activeAlerts.length > 1 ? 's' : ''}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(pendingVolunteers.length > 0 ? 'volunteers' : 'alerts')}
                  className="min-h-[44px] px-5 py-2 rounded-full bg-[#D9482B] hover:bg-[#B83B22] text-white text-sm font-bold transition-colors cursor-pointer shrink-0"
                >
                  Examiner
                </button>
              </div>
            )}

            {/* 4 cartes de synthèse cliquables */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                type="button"
                onClick={() => {
                  setRequestFilterTab('unmatched');
                  setActiveTab('requests');
                }}
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#14365D] text-left transition-all shadow-xs cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                  Élèves sans mentor
                </span>
                <div className="text-3xl font-extrabold text-[#14365D] mt-1">{countUnmatched}</div>
                <span className="text-xs font-semibold text-[#0E7C86] mt-1 inline-flex items-center gap-1">
                  Voir les demandes <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRequestFilterTab('reassignment');
                  setActiveTab('requests');
                }}
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#14365D] text-left transition-all shadow-xs cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                  Changements demandés
                </span>
                <div className="text-3xl font-extrabold text-[#D9482B] mt-1">{countReassignment}</div>
                <span className="text-xs font-semibold text-[#0E7C86] mt-1 inline-flex items-center gap-1">
                  Traiter les demandes <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('volunteers')}
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#14365D] text-left transition-all shadow-xs cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                  Bénévoles à valider
                </span>
                <div className="text-3xl font-extrabold text-[#C97A00] mt-1">{pendingVolunteers.length}</div>
                <span className="text-xs font-semibold text-[#0E7C86] mt-1 inline-flex items-center gap-1">
                  Examiner les dossiers <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('alerts')}
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-[#14365D] text-left transition-all shadow-xs cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                  Alertes ouvertes
                </span>
                <div className="text-3xl font-extrabold text-[#C62828] mt-1">{activeAlerts.length}</div>
                <span className="text-xs font-semibold text-[#0E7C86] mt-1 inline-flex items-center gap-1">
                  Ouvrir le suivi <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>

            {/* Indicateurs & Actions rapides */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
                <h2 className="text-xl font-bold text-[#14365D]">Indicateurs de suivi</h2>
                <div className="grid grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-[#F6F8FB]">
                    <span className="text-xs font-semibold text-slate-500 block">Élèves accompagnés</span>
                    <span className="text-2xl font-extrabold text-[#0E7C86]">
                      {pairings.filter((p) => p.status === 'ACTIVE').length}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F6F8FB]">
                    <span className="text-xs font-semibold text-slate-500 block">Bénévoles disponibles</span>
                    <span className="text-2xl font-extrabold text-[#14365D]">
                      {availableVolunteers.length}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F6F8FB]">
                    <span className="text-xs font-semibold text-slate-500 block">Missions publiées</span>
                    <span className="text-2xl font-extrabold text-[#14365D]">
                      {missions.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-3">
                <h2 className="text-xl font-bold text-[#14365D]">Actions rapides</h2>
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowMissionModal(true)}
                    className="min-h-[44px] w-full px-4 py-2.5 rounded-full bg-[#D9482B] hover:bg-[#B83B22] text-white text-sm font-bold cursor-pointer"
                  >
                    Publier une mission
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestFilterTab('unmatched');
                      setActiveTab('requests');
                    }}
                    className="min-h-[44px] w-full px-4 py-2.5 rounded-full border border-[#14365D] text-[#14365D] hover:bg-slate-50 text-sm font-bold cursor-pointer"
                  >
                    Attribuer un mentor
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      {/* TAB 1: Demandes d'élèves & Statuts de tutorat */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          {/* Header & Section Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#12355B] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#C97A00]" />
                Supervision des élèves &amp; Demandes de tutorat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Suivez en temps réel les élèves avec tuteur, les élèves en attente et les demandes de réattribution.
              </p>
            </div>
          </div>

          {/* Segmented Status Pills */}
          <div className="flex flex-wrap gap-2 p-1.5 bg-white border border-slate-200 shadow-xs rounded-2xl w-fit">
            <button
              onClick={() => setRequestFilterTab('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                requestFilterTab === 'all'
                  ? 'bg-[#12355B] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#12355B]'
              }`}
            >
              Toutes les demandes ({requests.length})
            </button>
            <button
              onClick={() => setRequestFilterTab('unmatched')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                requestFilterTab === 'unmatched'
                  ? 'bg-amber-50 text-amber-800 shadow-xs ring-1 ring-[#FFB627]'
                  : 'text-slate-600 hover:bg-amber-50/50 hover:text-[#C97A00]'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#FFB627]"></span>
              Sans tuteur / En attente ({countUnmatched})
            </button>
            <button
              onClick={() => setRequestFilterTab('matched')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                requestFilterTab === 'matched'
                  ? 'bg-emerald-50 text-emerald-800 shadow-xs ring-1 ring-emerald-500'
                  : 'text-slate-600 hover:bg-emerald-50/50 hover:text-emerald-700'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              Avec tuteur actif ({countMatched})
            </button>
            <button
              onClick={() => setRequestFilterTab('reassignment')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                requestFilterTab === 'reassignment'
                  ? 'bg-rose-50 text-rose-800 shadow-xs ring-1 ring-rose-500'
                  : 'text-rose-600 hover:bg-rose-50/60'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
              Changement de tuteur demandé ({countReassignment})
            </button>
          </div>

          {/* Search & Multi-Filters Toolbar */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Code élève, prénom, ville..."
                  value={requestSearch}
                  onChange={(e) => setRequestSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#12355B]"
                />
              </div>

              {/* Subject */}
              <select
                value={requestSubjectFilter}
                onChange={(e) => setRequestSubjectFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Toutes les matières</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              {/* Island */}
              <select
                value={requestIslandFilter}
                onChange={(e) => setRequestIslandFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Toutes les îles</option>
                <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                <option value="MWALI">Mohéli (Mwali)</option>
                <option value="FRANCE">Diaspora (France)</option>
              </select>

              {/* School Level */}
              <select
                value={requestLevelFilter}
                onChange={(e) => setRequestLevelFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Tous les niveaux scolaires</option>
                <option value="PRIMAIRE">Primaire</option>
                <option value="COLLEGE">Collège</option>
                <option value="LYCEE">Lycée</option>
              </select>
            </div>

            {(requestSearch || requestSubjectFilter !== 'ALL' || requestIslandFilter !== 'ALL' || requestLevelFilter !== 'ALL') && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs text-slate-400">
                <span>{filteredRequests.length} demande(s) correspondent à vos filtres</span>
                <button
                  onClick={() => {
                    setRequestSearch('');
                    setRequestSubjectFilter('ALL');
                    setRequestIslandFilter('ALL');
                    setRequestLevelFilter('ALL');
                  }}
                  className="text-[#12355B] font-semibold hover:underline cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </div>

          {/* Table / List */}
          <div className="bg-white rounded-2xl border border-slate-200 w-full overflow-x-auto shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white text-slate-900 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Élève & Code</th>
                    <th className="py-3 px-4">Niveau / Classe</th>
                    <th className="py-3 px-4">Matières & Ville</th>
                    <th className="py-3 px-4">Statut d'attribution</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                        Aucune demande d'élève ne correspond aux critères sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((r) => {
                      const pairing = getPairingForRequest(r);
                      const reassignmentPending = isReassignment(r);
                      const matched = isMatched(r);

                      return (
                        <tr
                          key={r.id}
                          className={`hover:bg-slate-50/60 transition-colors ${
                            reassignmentPending ? 'bg-amber-50/40 border-l-4 border-l-amber-500' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <div className="font-mono font-extrabold text-brand-blue text-sm">
                              {r.student_details?.anonymous_code}
                            </div>
                            <div className="text-xs text-slate-600 font-medium mt-0.5">
                              {r.student_details?.first_name} {r.student_details?.last_name_initial}.
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-900">{r.student_details?.grade}</span>
                            <span className="text-xs text-slate-500 block">
                              {r.student_details?.school_level_display}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 space-y-1">
                            <div className="font-medium text-slate-900">
                              {r.subjects_details?.map((s) => s.name).join(', ') || 'Général'}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              <span>{r.student_details?.city} ({r.student_details?.island_display?.split(' ')[0]})</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {reassignmentPending ? (
                              <div className="space-y-1.5 max-w-xs">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-200">
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                  Changement de tuteur demandé
                                </span>
                                {(pairing?.change_reason || r.change_reason) && (
                                  <div className="text-[11px] text-rose-900 bg-rose-50/90 p-2 rounded-xl border border-rose-200/80 leading-snug">
                                    <strong>Motif :</strong> « {pairing?.change_reason || r.change_reason} »
                                  </div>
                                )}
                                {pairing?.volunteer_details && (
                                  <div className="text-[11px] text-slate-500">
                                    Tuteur actuel : <span className="font-medium text-slate-700">{pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}</span>
                                  </div>
                                )}
                              </div>
                            ) : matched ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  En binôme actif
                                </span>
                                {pairing?.volunteer_details && (
                                  <div className="text-xs text-slate-700">
                                    Tuteur : <strong className="text-slate-900">{pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}</strong>
                                  </div>
                                )}
                                {pairing?.weekly_frequency && (
                                  <div className="text-[11px] text-slate-500">{pairing.weekly_frequency}</div>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                  <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  Sans tuteur (En attente)
                                </span>
                                <div className="text-[11px] text-slate-500">
                                  Urgence : <span className="font-medium text-slate-700">{r.urgency_display}</span>
                                </div>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            {reassignmentPending ? (
                              <button
                                onClick={() => openReassignForRequest(r)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                title="Réattribuer cet élève à un nouveau bénévole"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Réassigner en priorité</span>
                              </button>
                            ) : matched ? (
                              <div className="flex items-center justify-end gap-2">
                                {pairing && (
                                  <button
                                    onClick={() => setSelectedPairingForNotes(pairing)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#12355B]/5 text-[#12355B] hover:bg-[#12355B]/10 text-xs font-bold border border-[#12355B]/20 transition-colors cursor-pointer"
                                    title="Consulter le carnet de liaison"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>Échanges</span>
                                  </button>
                                )}
                                <button
                                  onClick={() => openReassignForRequest(r)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                                  title="Changer le bénévole pour ce binôme"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Changer</span>
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => openMatching(r)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#12355B] text-white text-xs font-bold hover:bg-teal-700 shadow-xs transition-colors cursor-pointer"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Trouver un bénévole</span>
                              </button>
                            )}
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
      )}

      {/* TAB 2: Vivier des Bénévoles, Compétences & Disponibilités */}
      {activeTab === 'volunteers' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#12355B] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#12355B]" />
                Vivier des Bénévoles & Cartographie des Compétences ({volunteerProfiles.length})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Consultez l'ensemble des bénévoles, filtrez selon les disciplines enseignées, créneaux disponibles, villes et charge d'attribution.
              </p>
            </div>
          </div>

          {/* Search & Multi-Filters Toolbar for Volunteers */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {/* Search volunteer */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Nom, email, ville, études/profession..."
                  value={volunteerSearch}
                  onChange={(e) => setVolunteerSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#12355B]"
                />
              </div>

              {/* Subject */}
              <select
                value={volunteerSubjectFilter}
                onChange={(e) => setVolunteerSubjectFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Toutes les matières enseignées</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              {/* Teaching level */}
              <select
                value={volunteerLevelFilter}
                onChange={(e) => setVolunteerLevelFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Tous les niveaux d'enseignement</option>
                <option value="PRIMAIRE">Primaire</option>
                <option value="COLLEGE">Collège</option>
                <option value="LYCEE">Lycée</option>
                <option value="TOUS">Tous niveaux</option>
              </select>

              {/* Island */}
              <select
                value={volunteerIslandFilter}
                onChange={(e) => setVolunteerIslandFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Toutes les îles / localisations</option>
                <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                <option value="MWALI">Mohéli (Mwali)</option>
                <option value="FRANCE">Diaspora (France)</option>
              </select>

              {/* Availability / Pairing load */}
              <select
                value={volunteerAvailabilityFilter}
                onChange={(e) => setVolunteerAvailabilityFilter(e.target.value as any)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Toutes les disponibilités d'affectation</option>
                <option value="AVAILABLE">Disponible immédiatement (0 binôme actif)</option>
                <option value="ASSIGNED">Déjà en binôme actif (1+ binômes)</option>
              </select>

              {/* Verification status */}
              <select
                value={volunteerStatusFilter}
                onChange={(e) => setVolunteerStatusFilter(e.target.value as any)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
              >
                <option value="ALL">Tous les statuts de vérification</option>
                <option value="VERIFIED">Profils vérifiés uniquement</option>
                <option value="PENDING">En attente de validation</option>
                <option value="REJECTED">Candidatures refusées</option>
              </select>
            </div>

            {(volunteerSearch || volunteerSubjectFilter !== 'ALL' || volunteerLevelFilter !== 'ALL' || volunteerIslandFilter !== 'ALL' || volunteerAvailabilityFilter !== 'ALL' || volunteerStatusFilter !== 'ALL') && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs text-slate-400">
                <span>{filteredVolunteers.length} bénévole(s) correspondent à vos critères</span>
                <button
                  onClick={() => {
                    setVolunteerSearch('');
                    setVolunteerSubjectFilter('ALL');
                    setVolunteerLevelFilter('ALL');
                    setVolunteerIslandFilter('ALL');
                    setVolunteerAvailabilityFilter('ALL');
                    setVolunteerStatusFilter('ALL');
                  }}
                  className="text-[#12355B] font-semibold hover:underline cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            )}
          </div>

          {/* Volunteers Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredVolunteers.length === 0 ? (
              <div className="col-span-full py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                Aucun bénévole ne correspond aux filtres de recherche.
              </div>
            ) : (
              filteredVolunteers.map((p) => {
                const activePairings = getVolunteerActivePairings(p.user);
                const isAvailable = activePairings.length === 0;

                return (
                  <div
                    key={p.id}
                    className="bg-slate-50 rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 hover:shadow-md transition-shadow"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-extrabold text-base text-[#12355B]">
                          {p.user_details?.first_name} {p.user_details?.last_name}
                        </h3>
                        <p className="text-xs text-slate-400">{p.user_details?.email}</p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            p.verification_status === 'VERIFIED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.verification_status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.verification_status === 'VERIFIED'
                            ? 'Vérifié'
                            : p.verification_status === 'REJECTED'
                            ? 'Refusé'
                            : 'À valider'}
                        </span>

                        {/* Availability Pill */}
                        {isAvailable ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            Disponible (0 élève)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                            <HeartHandshake className="w-3 h-3 text-blue-500" />
                            En binôme ({activePairings.length} élève{activePairings.length > 1 ? 's' : ''})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Active pairings details if already assigned */}
                    {activePairings.length > 0 && (
                      <div className="text-[11px] text-blue-900 bg-blue-50/80 p-2.5 rounded-xl border border-blue-100 space-y-1">
                        <strong>Élève(s) en accompagnement :</strong>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {activePairings.map((ap) => (
                            <span key={ap.id} className="font-mono font-bold bg-slate-50 px-2 py-0.5 rounded border border-blue-200 text-blue-800">
                              {ap.student_details?.anonymous_code} ({ap.subject_details?.name})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Volunteer details: Competencies & Dispos */}
                    <div className="space-y-2.5 text-xs text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          <strong>Localisation :</strong> {p.user_details?.island_display} ({p.user_details?.city || 'Non précisé'})
                        </span>
                      </div>

                      <div>
                        <strong>Matières enseignées :</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {p.subjects_details && p.subjects_details.length > 0 ? (
                            p.subjects_details.map((s) => (
                              <span
                                key={s.id}
                                className="px-2 py-0.5 rounded-md bg-teal-50 border border-[#12355B]/20 text-emerald-800 text-[11px] font-semibold"
                              >
                                {s.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 italic">Toutes matières</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          <strong>Niveaux :</strong> {p.levels_can_teach_display} • <strong>Rythme :</strong> {p.hours_per_week}h/semaine
                        </span>
                      </div>

                      <div className="flex items-start gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>
                          <strong>Disponibilités :</strong> {p.availabilities || 'Non renseignées'}
                        </span>
                      </div>

                      {p.profession_or_studies && (
                        <div className="flex items-center gap-1.5">
                          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            <strong>Profession / Études :</strong> {p.profession_or_studies}
                          </span>
                        </div>
                      )}

                      {p.experience && (
                        <div className="pt-1 text-slate-400 italic border-t border-slate-200/60">
                          « {p.experience} »
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                      <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <ShieldCheck className="w-4 h-4" />
                        <span>Charte éthique signée</span>
                      </div>

                      {p.verification_status === 'PENDING' ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleValidateVolunteer(p.id, 'REJECTED')}
                            className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Refuser
                          </button>
                          <button
                            onClick={() => handleValidateVolunteer(p.id, 'VERIFIED')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                          >
                            Valider le profil
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">Dossier vérifié</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Binômes & Carnet de liaison (F06, F11) */}
      {activeTab === 'pairings' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#12355B] flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#12355B]" />
              Binômes d'accompagnement en cours ({pairings.length})
            </h2>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 w-full overflow-x-auto shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-white text-slate-900 uppercase text-[11px] font-semibold tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Code Élève</th>
                    <th className="py-3 px-4">Tuteur Bénévole</th>
                    <th className="py-3 px-4">Discipline</th>
                    <th className="py-3 px-4">Rythme convenu</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4 text-right">Actions & Carnet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {pairings.map((p) => {
                    const isReassign = p.status === 'REASSIGNMENT_REQUESTED';
                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-slate-50/50 transition-colors ${
                          isReassign ? 'bg-rose-50/40 border-l-4 border-l-rose-500' : ''
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-brand-blue">
                            {p.student_details?.anonymous_code}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.student_details?.first_name} ({p.student_details?.city})
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {p.volunteer_details?.first_name} {p.volunteer_details?.last_name}
                        </td>
                        <td className="py-3 px-4">{p.subject_details?.name}</td>
                        <td className="py-3 px-4 text-slate-500">{p.weekly_frequency}</td>
                        <td className="py-3 px-4">
                          {isReassign ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                <AlertCircle className="w-3 h-3 text-rose-600" />
                                Changement demandé
                              </span>
                              {p.change_reason && (
                                <p className="text-[11px] text-rose-900 italic max-w-xs leading-snug">
                                  « {p.change_reason} »
                                </p>
                              )}
                            </div>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                p.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {p.status_display}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedPairingForNotes(p)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#12355B]/5 hover:bg-[#12355B]/10 text-[#12355B] text-xs font-bold border border-[#12355B]/20 shadow-2xs transition-colors cursor-pointer"
                              title="Consulter les échanges"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Échanges</span>
                            </button>
                            {(p.status === 'ACTIVE' || isReassign) && (
                              <button
                                onClick={() => {
                                  setReassignPairing(p);
                                  setReassignForm({
                                    new_volunteer_id: 0,
                                    reason: p.change_reason || '',
                                    weekly_frequency: p.weekly_frequency || '',
                                  });
                                  setReassignSuccess(false);
                                  setReassignError('');
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer ${
                                  isReassign
                                    ? 'bg-[#12355B] hover:bg-[#1C4D82] text-white'
                                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
                                }`}
                                title="Réassigner ce binôme à un nouveau bénévole"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>{isReassign ? 'Réassigner' : 'Réassigner'}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Alertes de suivi (F10) */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#12355B] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-500" />
            Alertes opérationnelles & Rappels ({activeAlerts.length} actives)
          </h2>

          <div className="space-y-3">
            {alerts.length === 0 ? (
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
                Aucune alerte opérationnelle signalée.
              </div>
            ) : (
              alerts.map((alt) => (
                <div
                  key={alt.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    alt.is_resolved
                      ? 'bg-slate-50 border-slate-200 text-slate-500 opacity-60'
                      : 'bg-rose-50 border-rose-200 text-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-rose-700 uppercase tracking-wide">
                        {alt.severity_display}
                      </span>
                      <h3 className="font-bold text-sm text-[#12355B]">{alt.title}</h3>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{alt.description}</p>
                  </div>

                  {!alt.is_resolved && (
                    <button
                      onClick={() => resolveAlert(alt.id)}
                      className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-slate-50 border border-rose-300 text-rose-700 hover:bg-rose-100 text-xs font-semibold shadow-sm transition-colors"
                    >
                      Marquer comme résolue
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: Publications & Missions du site web */}
      {activeTab === 'publications' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPubSection('articles')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                  pubSection === 'articles'
                    ? 'bg-[#12355B] text-white shadow'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Newspaper className="w-4 h-4" />
                Actualités &amp; Publications ({articles.length})
              </button>
              <button
                type="button"
                onClick={() => setPubSection('missions')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                  pubSection === 'missions'
                    ? 'bg-[#12355B] text-white shadow'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                Missions publiées ({missions.length})
              </button>
            </div>

            {pubSection === 'articles' ? (
              <button
                type="button"
                onClick={openCreateArticle}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFB627] hover:bg-[#E09600] text-[#0B223B] font-extrabold text-xs sm:text-sm shadow transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Nouvel article / publication
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowMissionModal(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FFB627] hover:bg-[#E09600] text-[#0B223B] font-extrabold text-xs sm:text-sm shadow transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Nouvelle mission publique
              </button>
            )}
          </div>

          {pubSection === 'articles' && (
            <div className="space-y-3">
              {articles.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs sm:text-sm text-slate-500">
                  Aucune publication pour le moment. Cliquez sur &laquo;&nbsp;Nouvel article / publication&nbsp;&raquo; pour publier votre premier article sur le site.
                </div>
              ) : (
                articles.map((art) => (
                  <div
                    key={art.id}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                      art.is_published ? 'border-slate-200' : 'border-amber-200 bg-amber-50/30'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            art.is_published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {art.is_published ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          {art.is_published ? 'En ligne' : 'Désactivée (masquée)'}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#12355B]/10 text-[#12355B] text-[11px] font-semibold">
                          {art.category_display || art.category}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(art.published_at).toLocaleDateString('fr-FR')} • {art.author_name}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm sm:text-base text-[#12355B]">{art.title}</h3>
                      <p className="text-xs text-slate-600 line-clamp-2">{art.excerpt}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleArticlePublished(art)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          art.is_published
                            ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {art.is_published ? 'Désactiver' : 'Activer'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditArticle(art)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#12355B] text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Modifier
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteArticle(art)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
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

          {pubSection === 'missions' && (
            <div className="space-y-3">
              {missions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs sm:text-sm text-slate-500">
                  Aucune mission publiée pour le moment.
                </div>
              ) : (
                missions.map((mission) => {
                  const isOpen = mission.status === 'OPEN';
                  return (
                    <div
                      key={mission.id}
                      className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                        isOpen ? 'border-slate-200' : 'border-amber-200 bg-amber-50/30'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              isOpen
                                ? 'bg-emerald-100 text-emerald-800'
                                : mission.status === 'FILLED'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isOpen ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            {isOpen
                              ? 'Active (en ligne)'
                              : mission.status === 'FILLED'
                              ? 'Pourvue (masquée)'
                              : 'Désactivée (masquée)'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#12355B]/10 text-[#12355B] text-[11px] font-semibold">
                            {mission.subject_name}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {mission.island} ({mission.city}) • {mission.applications_count || 0} candidature(s)
                          </span>
                        </div>
                        <h3 className="font-bold text-sm sm:text-base text-[#12355B]">{mission.title}</h3>
                        <p className="text-xs text-slate-600 line-clamp-2">{mission.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateMissionStatus(mission, isOpen ? 'CLOSED' : 'OPEN')}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isOpen
                              ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {isOpen ? 'Désactiver' : 'Activer'}
                        </button>

                        {mission.status !== 'FILLED' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateMissionStatus(mission, 'FILLED')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#12355B] text-xs font-bold transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Pourvue
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDeleteMission(mission)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Supprimer
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: Centre d'Administration Complète (A à Z) */}
      {activeTab === 'admin' && (
        <AdminControlCenter onSubjectsChanged={() => void fetchData()} />
      )}

      {/* MODAL 1 : Moteur de Correspondance & Attribution (F06) */}
      {activeRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-50 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold text-[#12355B] uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Moteur de correspondance intelligente (F06)
                </span>
                <h3 className="text-xl font-bold text-[#12355B] mt-1">
                  Attribuer un bénévole à {activeRequest.student_details?.first_name} (
                  <span className="font-mono">{activeRequest.student_details?.anonymous_code}</span>)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Matière : {activeRequest.subjects_details?.map((s) => s.name).join(', ')} • {activeRequest.student_details?.grade} ({activeRequest.student_details?.city})
                </p>
              </div>

              <button
                onClick={() => setActiveRequest(null)}
                className="text-slate-400 hover:text-slate-600 p-1 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            {matchingSuccess ? (
              <div className="p-8 text-center space-y-3 bg-emerald-50 rounded-2xl border border-[#12355B]/20">
                <CheckCircle2 className="w-12 h-12 text-[#12355B] mx-auto" />
                <h4 className="text-lg font-bold text-emerald-950">Binôme créé avec succès !</h4>
                <p className="text-xs text-emerald-800 max-w-md mx-auto">
                  Le bénévole et la famille ont été notifiés de la mise en relation. Le bénévole pourra dès maintenant planifier les séances.
                </p>
                <button
                  onClick={() => setActiveRequest(null)}
                  className="mt-2 px-6 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold shadow"
                >
                  Fermer
                </button>
              </div>
            ) : loadingSuggestions ? (
              <div className="text-center py-12 text-sm text-slate-400">
                Calcul des correspondances d'affinité en cours...
              </div>
            ) : suggestions.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-sm font-semibold text-slate-600">
                  Aucun bénévole disponible ne correspond actuellement à tous les critères.
                </p>
                <p className="text-xs text-slate-400">
                  Vous pouvez publier une mission d'appel au bénévolat sur le site public pour susciter de nouvelles candidatures.
                </p>
                <button
                  onClick={() => {
                    setActiveRequest(null);
                    setShowMissionModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold shadow"
                >
                  <PlusCircle className="w-4 h-4" />
                  Publier une mission pour cette demande
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                  Candidats recommandés par score d'adéquation :
                </span>

                <div className="space-y-3">
                  {suggestions.map((sug) => (
                    <div
                      key={sug.volunteer_id}
                      className="p-4 rounded-2xl border border-slate-200 hover:border-[#12355B] bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-[#12355B] text-sm">{sug.volunteer_name}</h4>
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-[#C97A00] text-[11px] font-bold">
                            Score : {sug.score}/100
                          </span>
                        </div>

                        <div className="text-xs text-slate-400">
                          {sug.island} • Dispos : {sug.availabilities || 'Non renseigné'}
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {sug.reasons.map((r, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[10px] text-slate-600 font-medium"
                            >
                              ✓ {r}
                            </span>
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => confirmPairing(sug.volunteer_id)}
                        className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white font-bold text-xs shadow-sm transition-colors whitespace-nowrap"
                      >
                        Valider ce binôme
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 2 : Publier un appel au bénévolat (F04) */}
      {showMissionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-50 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold text-[#12355B] uppercase tracking-wide">
                  Diffusion Publique (F04)
                </span>
                <h3 className="text-xl font-bold text-[#12355B]">
                  Publier une nouvelle mission bénévole
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  L'appel sera visible sur la page publique « Missions » sans divulguer de données personnelles.
                </p>
              </div>

              <button
                onClick={() => setShowMissionModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateMissionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Titre de la mission *
                </label>
                <input
                  type="text"
                  required
                  value={missionForm.title}
                  onChange={(e) => setMissionForm({ ...missionForm, title: e.target.value })}
                  placeholder="Ex: Soutien en Mathématiques - Niveau Collège (3ème)"
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#12355B]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Matière *</label>
                  <select
                    value={missionForm.subject}
                    onChange={(e) => setMissionForm({ ...missionForm, subject: Number(e.target.value) })}
                    className="w-full text-xs sm:text-sm px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Niveau scolaire *</label>
                  <input
                    type="text"
                    required
                    value={missionForm.school_level}
                    onChange={(e) => setMissionForm({ ...missionForm, school_level: e.target.value })}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Île</label>
                  <select
                    value={missionForm.island}
                    onChange={(e) => setMissionForm({ ...missionForm, island: e.target.value })}
                    className="w-full text-xs sm:text-sm px-2.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none"
                  >
                    <option value="Grande Comore (Ngazidja)">Ngazidja</option>
                    <option value="Anjouan (Ndzuwani)">Ndzuwani</option>
                    <option value="Mohéli (Mwali)">Mwali</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Ville</label>
                  <input
                    type="text"
                    value={missionForm.city}
                    onChange={(e) => setMissionForm({ ...missionForm, city: e.target.value })}
                    className="w-full text-xs sm:text-sm px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Format</label>
                  <select
                    value={missionForm.format}
                    onChange={(e) => setMissionForm({ ...missionForm, format: e.target.value })}
                    className="w-full text-xs sm:text-sm px-2.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none"
                  >
                    <option value="REMOTE">À distance</option>
                    <option value="IN_PERSON">Présentiel</option>
                    <option value="EITHER">Au choix</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Engagement horaire attendu
                </label>
                <input
                  type="text"
                  value={missionForm.expected_commitment}
                  onChange={(e) => setMissionForm({ ...missionForm, expected_commitment: e.target.value })}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Description anonymisée des besoins *
                </label>
                <textarea
                  required
                  rows={3}
                  value={missionForm.description}
                  onChange={(e) => setMissionForm({ ...missionForm, description: e.target.value })}
                  placeholder="Décrivez les objectifs généraux sans divulguer l'identité de l'enfant..."
                  className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#12355B]/20"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowMissionModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submittingMission}
                  className="px-5 py-2 rounded-xl bg-[#12355B] text-white text-xs font-bold hover:bg-teal-700 shadow disabled:opacity-50"
                >
                  {submittingMission ? 'Publication...' : 'Publier la mission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3 : Carnet de liaison encadré (F11) */}
      {selectedPairingForNotes && (
        <LiaisonNotebookModal
          isOpen={true}
          onClose={() => setSelectedPairingForNotes(null)}
          pairing={selectedPairingForNotes}
        />
      )}

      {/* MODAL 4 : Réassigner / Transférer le binôme à un nouveau bénévole */}
      {reassignPairing && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-50 rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1">
                  <UserCheck className="w-3.5 h-3.5" /> Passation de binôme
                </div>
                <h3 className="text-xl font-bold text-[#12355B]">
                  Réattribuer l'élève {reassignPairing.student_details?.anonymous_code}
                </h3>
              </div>
              <button
                onClick={() => setReassignPairing(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            {/* Encadré d'information sur la traçabilité */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between items-center text-slate-600">
                <span>Tuteur actuel :</span>
                <strong className="text-[#12355B]">
                  {reassignPairing.volunteer_details?.first_name} {reassignPairing.volunteer_details?.last_name}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Matière principale :</span>
                <strong className="text-brand-blue">{reassignPairing.subject_details?.name}</strong>
              </div>
              <p className="text-slate-400 pt-1 border-t border-slate-200/80 leading-relaxed italic">
                🔒 Garantie d'historique : Toutes les séances et bilans de l'ancien tuteur restent conservés dans les archives. Un nouveau binôme actif sera généré avec accès au livret de compétences de l'élève.
              </p>
            </div>

            {reassignError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {reassignError}
              </div>
            )}

            {reassignSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Passation effectuée avec succès ! Mise à jour des binômes...</span>
              </div>
            ) : (
              <form onSubmit={handleReassignSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Nouveau bénévole tuteur *
                  </label>
                  <select
                    required
                    value={reassignForm.new_volunteer_id}
                    onChange={(e) => setReassignForm({ ...reassignForm, new_volunteer_id: Number(e.target.value) })}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-[#12355B]"
                  >
                    <option value="">Sélectionnez un tuteur bénévole disponible</option>
                    {volunteerProfiles
                      .filter((vp) => vp.verification_status === 'VERIFIED' && vp.user !== reassignPairing.volunteer)
                      .map((vp) => (
                        <option key={vp.user} value={vp.user}>
                          {vp.user_details?.first_name} {vp.user_details?.last_name} ({vp.user_details?.island_display} • {vp.levels_can_teach_display})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Motif de la réattribution *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Fin de disponibilité du bénévole, changement d'horaires, déménagement..."
                    value={reassignForm.reason}
                    onChange={(e) => setReassignForm({ ...reassignForm, reason: e.target.value })}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#12355B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Rythme convenu pour le nouveau tuteur
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 1 séance de 1h30 par semaine"
                    value={reassignForm.weekly_frequency}
                    onChange={(e) => setReassignForm({ ...reassignForm, weekly_frequency: e.target.value })}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#12355B]"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setReassignPairing(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReassign || !reassignForm.new_volunteer_id}
                    className="px-5 py-2 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs font-bold shadow disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{submittingReassign ? 'Transfert en cours...' : 'Valider la passation'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Contrôle Mode Maintenance (Équipe technique uniquement) */}
      {isTechTeam && showMaintenanceModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5 border-t-4 border-t-[#FFB627]">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-xs font-bold text-[#C97A00] uppercase tracking-wide flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5" /> Administration système
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-[#12355B] mt-0.5">
                  Mode Maintenance du Site
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowMaintenanceModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-[#12355B] cursor-pointer"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              siteStatus.maintenance_mode
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}>
              <div className="text-xs sm:text-sm font-bold">
                {siteStatus.maintenance_mode
                  ? '🔴 Le site est actuellement EN MAINTENANCE pour le public.'
                  : '🟢 Le site est actuellement EN LIGNE et accessible à tous.'}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Durée estimée affichée aux visiteurs
                </label>
                <input
                  type="text"
                  value={siteStatus.estimated_duration}
                  onChange={(e) => setSiteStatus({ ...siteStatus, estimated_duration: e.target.value })}
                  placeholder="Ex: Moins de 30 minutes"
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#12355B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Message affiché sur la page de maintenance
                </label>
                <textarea
                  rows={3}
                  value={siteStatus.maintenance_message}
                  onChange={(e) => setSiteStatus({ ...siteStatus, maintenance_message: e.target.value })}
                  className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#12355B]"
                />
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs font-bold text-[#12355B]">
                  Sécurité : Durée des liens d&apos;inscription et codes OTP
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Validité lien confirmation e-mail (heures)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={168}
                      value={siteStatus.email_confirmation_expiry_hours}
                      onChange={(e) =>
                        setSiteStatus({
                          ...siteStatus,
                          email_confirmation_expiry_hours: Math.max(1, parseInt(e.target.value, 10) || 24),
                        })
                      }
                      className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#12355B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Validité code OTP nouvel appareil (minutes)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={siteStatus.otp_expiry_minutes}
                      onChange={(e) =>
                        setSiteStatus({
                          ...siteStatus,
                          otp_expiry_minutes: Math.max(1, parseInt(e.target.value, 10) || 10),
                        })
                      }
                      className="w-full text-xs sm:text-sm px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:border-[#12355B]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {maintenanceSavedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                {maintenanceSavedMsg}
              </div>
            )}

            <div className="flex flex-col sm:flex-row justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMaintenanceSavedMsg('');
                  setShowMaintenanceModal(false);
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={savingMaintenance}
                onClick={async () => {
                  setSavingMaintenance(true);
                  setMaintenanceSavedMsg('');
                  try {
                    const res = await apiClient.patch('/cms/status/', {
                      maintenance_message: siteStatus.maintenance_message,
                      estimated_duration: siteStatus.estimated_duration,
                      email_confirmation_expiry_hours: siteStatus.email_confirmation_expiry_hours,
                      otp_expiry_minutes: siteStatus.otp_expiry_minutes,
                    });
                    setSiteStatus(res.data);
                    window.dispatchEvent(new CustomEvent('site-status-updated', { detail: res.data }));
                    setMaintenanceSavedMsg('Paramètres enregistrés avec succès.');
                  } catch {
                    alert("Erreur lors de l'enregistrement des paramètres.");
                  } finally {
                    setSavingMaintenance(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs font-bold shadow transition-all cursor-pointer disabled:opacity-50"
              >
                Enregistrer les durées
              </button>
              <button
                type="button"
                disabled={savingMaintenance}
                onClick={async () => {
                  setSavingMaintenance(true);
                  setMaintenanceSavedMsg('');
                  try {
                    const nextMode = !siteStatus.maintenance_mode;
                    const res = await apiClient.patch('/cms/status/', {
                      maintenance_mode: nextMode,
                      maintenance_message: siteStatus.maintenance_message,
                      estimated_duration: siteStatus.estimated_duration,
                      email_confirmation_expiry_hours: siteStatus.email_confirmation_expiry_hours,
                      otp_expiry_minutes: siteStatus.otp_expiry_minutes,
                    });
                    setSiteStatus(res.data);
                    window.dispatchEvent(new CustomEvent('site-status-updated', { detail: res.data }));
                  } catch {
                    alert("Erreur lors de la mise à jour du mode maintenance.");
                  } finally {
                    setSavingMaintenance(false);
                  }
                }}
                className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold shadow transition-all cursor-pointer disabled:opacity-50 ${
                  siteStatus.maintenance_mode
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {savingMaintenance
                  ? 'Enregistrement...'
                  : siteStatus.maintenance_mode
                  ? '✅ Remettre le site en ligne'
                  : '🔧 Activer le mode maintenance'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL : Création / Édition d'Article ou Publication */}
      {showArticleModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveArticle}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#12355B] flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-[#C97A00]" />
                {editingArticle ? 'Modifier la publication' : 'Nouvelle publication sur le site'}
              </h3>
              <button
                type="button"
                onClick={() => setShowArticleModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Titre *</label>
                <input
                  type="text"
                  required
                  value={articleForm.title}
                  onChange={(e) => setArticleForm({ ...articleForm, title: e.target.value })}
                  placeholder="Ex: Bilan de la rentrée scolaire aux Comores"
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Catégorie *</label>
                <select
                  value={articleForm.category}
                  onChange={(e) =>
                    setArticleForm({
                      ...articleForm,
                      category: e.target.value as 'NEWS' | 'PEDAGOGY' | 'COMMUNITY',
                    })
                  }
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                >
                  <option value="NEWS">Actualité du projet</option>
                  <option value="PEDAGOGY">Pédagogie &amp; Méthodes</option>
                  <option value="COMMUNITY">Vie associative &amp; Témoignages</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Auteur</label>
                <input
                  type="text"
                  value={articleForm.author_name}
                  onChange={(e) => setArticleForm({ ...articleForm, author_name: e.target.value })}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Image (URL optionnelle)</label>
                <input
                  type="url"
                  value={articleForm.image_url}
                  onChange={(e) => setArticleForm({ ...articleForm, image_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Résumé / Accroche *</label>
                <textarea
                  rows={2}
                  required
                  maxLength={400}
                  value={articleForm.excerpt}
                  onChange={(e) => setArticleForm({ ...articleForm, excerpt: e.target.value })}
                  className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Contenu complet *</label>
                <textarea
                  rows={6}
                  required
                  value={articleForm.content}
                  onChange={(e) => setArticleForm({ ...articleForm, content: e.target.value })}
                  className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-200 bg-slate-50 focus:border-[#12355B] focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={articleForm.is_published}
                onChange={(e) => setArticleForm({ ...articleForm, is_published: e.target.checked })}
                className="rounded border-slate-300 text-[#12355B]"
              />
              Publier immédiatement (visible publiquement dans Actualités)
            </label>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowArticleModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingArticle}
                className="px-5 py-2.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs font-bold shadow transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingArticle
                  ? 'Enregistrement...'
                  : editingArticle
                  ? 'Enregistrer les modifications'
                  : 'Publier sur le site'}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
    </div>
  );
};
