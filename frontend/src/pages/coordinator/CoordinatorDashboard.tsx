import React, { useEffect, useRef, useState } from 'react';
import { apiClient, extractResults } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { notifyError, notifySuccess } from '../../utils/errorBus';
import { SupportRequest, Pairing, VolunteerProfile, Alert, Subject } from '../../types';
import { LiaisonNotebookModal } from '../../components/LiaisonNotebookModal';
import { FamilyStudentIntakeModal } from '../../components/FamilyStudentIntakeModal';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import { Reveal } from '../../components/Reveal';
import { DashboardSidebarLayout } from '../../components/DashboardSidebarLayout';
import { SessionFeedbackTab } from '../admin/components/SessionFeedbackTab';
import {
  Users,
  HeartHandshake,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  ShieldCheck,
  PlusCircle,
  Clock,
  MapPin,
  MessageSquare,
  XCircle,
  UserCheck,
  Search,
  GraduationCap,
  Briefcase,
  AlertCircle,
  SlidersHorizontal,
  LayoutGrid,
  List,
  ChevronDown,
} from 'lucide-react';

interface Suggestion {
  volunteer_id: number;
  volunteer_name: string;
  volunteer_email: string;
  island: string;
  origin_city_name?: string;
  origin_island_name?: string;
  assignment_scope?: string;
  is_cross_territory?: boolean;
  score: number;
  reasons: string[];
  availabilities: string;
}

export const CoordinatorDashboard: React.FC = () => {
  const { user } = useAuth();
  const scope = user?.territorial_scope;
  const isNational = Boolean(
    scope?.is_national || user?.role === 'ADMIN' || user?.role === 'TECH' || user?.is_superuser
  );
  const isIslandManager = scope?.level === 'ISLAND';
  const canValidate = isNational || Boolean(scope?.permissions?.can_validate_registrations);
  const canCrossTerritory = isNational || Boolean(scope?.permissions?.can_authorize_cross_territory);
  const [activeTab, setActiveTab] = useState<'requests' | 'volunteers' | 'pairings' | 'alerts' | 'feedback'>('requests');
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [pairings, setPairings] = useState<Pairing[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [volunteerProfiles, setVolunteerProfiles] = useState<VolunteerProfile[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);

  // Matching Modal
  const [activeRequest, setActiveRequest] = useState<SupportRequest | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [matchingSuccess, setMatchingSuccess] = useState(false);
  const [matchingScope, setMatchingScope] = useState<'same_city' | 'same_island' | 'all_islands'>('same_city');
  const [crossTerritoryReason, setCrossTerritoryReason] = useState('');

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
  // Modal Nouvelle inscription / Famille & Élève (Guichet bureau / téléphone / import)
  const [showIntakeModal, setShowIntakeModal] = useState(false);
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
  const [volunteerViewMode, setVolunteerViewMode] = useState<'cards' | 'list'>('cards');
  const [showMoreVolunteerFilters, setShowMoreVolunteerFilters] = useState(false);
  const moreFiltersRef = useRef<HTMLDivElement | null>(null);

  const fetchData = async () => {
    try {
      const [reqRes, pairRes, alertRes, volRes, subjRes] = await Promise.all([
        apiClient.get<SupportRequest[]>('/pedagogy/requests/'),
        apiClient.get<Pairing[]>('/matching/pairings/'),
        apiClient.get<Alert[]>('/safeguarding/alerts/'),
        apiClient.get<VolunteerProfile[]>('/volunteering/profiles/'),
        apiClient.get<Subject[]>('/pedagogy/subjects/'),
      ]);
      setRequests(extractResults<SupportRequest>(reqRes.data));
      setPairings(extractResults<Pairing>(pairRes.data));
      setAlerts(extractResults<Alert>(alertRes.data));
      setVolunteerProfiles(extractResults<VolunteerProfile>(volRes.data));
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

  useEffect(() => {
    if (!showMoreVolunteerFilters) return undefined;
    const handleOutside = (event: MouseEvent) => {
      if (moreFiltersRef.current && !moreFiltersRef.current.contains(event.target as Node)) {
        setShowMoreVolunteerFilters(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMoreVolunteerFilters(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [showMoreVolunteerFilters]);

  const fetchMatchingSuggestions = async (
    req: SupportRequest,
    scopeMode: 'same_city' | 'same_island' | 'all_islands' = 'same_city'
  ) => {
    setLoadingSuggestions(true);
    try {
      const res = await apiClient.get<{ suggestions: Suggestion[] }>(
        `/matching/suggestions/${req.id}/?scope=${scopeMode}`
      );
      setSuggestions(res.data?.suggestions || []);
    } catch (err) {
      notifyError(err, 'Impossible de charger ces suggestions territoriales.');
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const openMatching = async (req: SupportRequest) => {
    setActiveRequest(req);
    setMatchingScope('same_city');
    setCrossTerritoryReason('');
    setMatchingSuccess(false);
    await fetchMatchingSuggestions(req, 'same_city');
  };

  const confirmPairing = async (sug: Suggestion) => {
    if (!activeRequest) return;
    if (sug.is_cross_territory && !isNational && !crossTerritoryReason.trim()) {
      notifyError(null, "Veuillez renseigner un motif pour cette affectation hors commune / interinsulaire.");
      return;
    }
    try {
      await apiClient.post('/matching/pairings/', {
        student: activeRequest.student,
        volunteer: sug.volunteer_id,
        subject: activeRequest.subjects[0],
        support_request: activeRequest.id,
        weekly_frequency: '1 séance de 1h30 par semaine',
        cross_territory_reason: crossTerritoryReason.trim(),
      });
      setMatchingSuccess(true);
      fetchData();
    } catch (err) {
      notifyError(err, "Erreur lors de la création du binôme.");
    }
  };

  const handleValidateStudent = async (studentId: number, decision: 'VALIDATED' | 'REJECTED') => {
    try {
      await apiClient.post(`/pedagogy/students/${studentId}/validate/`, { decision });
      notifySuccess(
        decision === 'VALIDATED'
          ? "Inscription élève et ville d'origine validées."
          : 'Dossier élève rejeté.'
      );
      fetchData();
    } catch (err) {
      notifyError(err, "Erreur lors de la validation du dossier élève.");
    }
  };

  const handleValidateVolunteer = async (profileId: number, status: 'VERIFIED' | 'REJECTED') => {
    try {
      const res = await apiClient.patch<VolunteerProfile>(`/volunteering/profiles/${profileId}/`, {
        verification_status: status,
      });
      setVolunteerProfiles((prev) =>
        prev.map((p) => (p.id === profileId ? res.data : p))
      );
    } catch (err) {
      notifyError(err, "Erreur lors de la mise à jour du profil bénévole.");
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
      notifySuccess("Mission d'appel au bénévolat publiée avec succès sur le site public !");
    } catch (err) {
      notifyError(err, "Erreur lors de la publication de la mission.");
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
      notifyError(err, "Erreur lors de la résolution de l'alerte.");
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
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <span>Chargement du tableau de bord...</span>
      </div>
    );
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
      const name = `${r.student_details?.first_name || ''} ${r.student_details?.last_name || ''}`.toLowerCase();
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

  const activeSecondaryVolunteerFilters =
    (volunteerLevelFilter !== 'ALL' ? 1 : 0) +
    (isNational && volunteerIslandFilter !== 'ALL' ? 1 : 0);

  const inputCls =
    'w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E5E7EB] bg-white text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:border-[#0A6B74] transition-colors';

  return (
    <div className="jm-coord-light min-h-screen bg-white text-[#111827] pb-16">
      {/* 1. En-tête compact sur une ligne (mode clair strict) */}
      <header className="bg-white border-b border-[#E5E7EB]">
        <div className="w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#111827] whitespace-nowrap">
                Tableau de bord opérationnel
              </h1>
              <TerritorialBanner user={user} variant="compact-light" />
            </div>

            <button
              type="button"
              onClick={() => setShowMissionModal(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs sm:text-sm transition-colors shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>Publier un appel au bénévolat</span>
            </button>
          </div>
        </div>
      </header>

      <div className="w-full px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5 sm:space-y-6">
        {/* 2. Bandeau de 4 KPI plats sur fond clair */}
        <Reveal variant="up">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('requests')}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                activeTab === 'requests'
                  ? 'bg-[#F5F5F7] border-[#0A6B74] ring-1 ring-[#0A6B74]/20'
                  : 'bg-white border-[#E5E7EB] hover:bg-[#F5F5F7]/60'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider block">
                Demandes totales
              </span>
              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] mt-1">
                {requests.length}
              </div>
              <span className="text-xs text-[#92400E] font-medium block mt-1">
                {countUnmatched} sans tuteur &bull; {countReassignment} chgt
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('volunteers')}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                activeTab === 'volunteers'
                  ? 'bg-[#F5F5F7] border-[#0A6B74] ring-1 ring-[#0A6B74]/20'
                  : 'bg-white border-[#E5E7EB] hover:bg-[#F5F5F7]/60'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider block">
                Bénévoles inscrits
              </span>
              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0A6B74] mt-1">
                {volunteerProfiles.length}
              </div>
              <span className="text-xs text-[#065F46] font-medium block mt-1">
                {availableVolunteers.length} dispo(s) &bull; {pendingVolunteers.length} à valider
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pairings')}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                activeTab === 'pairings'
                  ? 'bg-[#F5F5F7] border-[#0A6B74] ring-1 ring-[#0A6B74]/20'
                  : 'bg-white border-[#E5E7EB] hover:bg-[#F5F5F7]/60'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider block">
                Binômes actifs
              </span>
              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] mt-1">
                {pairings.filter((p) => p.status === 'ACTIVE').length}
              </div>
              <span className="text-xs text-[#4B5563] block mt-1">Accompagnements en cours</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                activeTab === 'alerts'
                  ? 'bg-[#FEF2F2] border-[#B91C1C] ring-1 ring-[#B91C1C]/20'
                  : 'bg-white border-[#E5E7EB] hover:bg-[#F5F5F7]/60'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#4B5563] uppercase tracking-wider block">
                Alertes opérationnelles
              </span>
              <div className="text-2xl sm:text-3xl font-bold tracking-tight text-[#B91C1C] mt-1">
                {activeAlerts.length}
              </div>
              <span className="text-xs text-[#B91C1C] font-medium block mt-1">
                {activeAlerts.length > 0 ? 'Action requise' : 'Aucune alerte'}
              </span>
            </button>
          </div>
        </Reveal>

        {/* Navigation latérale claire (~220px) + contenu principal */}
        <DashboardSidebarLayout
          variant="light-compact"
          title="Coordination"
          subtitle="Pilotage des suivis"
          navAriaLabel="Menu de la coordination"
          activeId={activeTab}
          onSelect={(id) => setActiveTab(id as 'requests' | 'volunteers' | 'pairings' | 'alerts' | 'feedback')}
          items={[
            {
              id: 'requests',
              label: 'Élèves & Demandes',
              icon: <BookOpen className="w-4 h-4" />,
              count: requests.length,
              badge: countReassignment > 0 ? `${countReassignment} chgt` : undefined,
              badgeTone: 'coral',
            },
            {
              id: 'volunteers',
              label: 'Vivier Bénévoles',
              icon: <Users className="w-4 h-4" />,
              count: volunteerProfiles.length,
              badge: pendingVolunteers.length > 0 ? `${pendingVolunteers.length}` : undefined,
              badgeTone: 'gold',
            },
            {
              id: 'pairings',
              label: 'Binômes & Carnet',
              icon: <HeartHandshake className="w-4 h-4" />,
              count: pairings.length,
            },
            {
              id: 'alerts',
              label: 'Alertes de suivi',
              icon: <AlertTriangle className="w-4 h-4" />,
              count: activeAlerts.length,
              badgeTone: 'coral',
            },
            {
              id: 'feedback',
              label: 'Retours Séances',
              icon: <ClipboardCheck className="w-4 h-4" />,
            },
          ]}
        >

        {/* TAB 1: Demandes d'élèves & Statuts de tutorat */}
        {activeTab === 'requests' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111827] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#0A6B74]" />
                  <span>Supervision des élèves &amp; Demandes de tutorat</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5563] mt-0.5">
                  Suivez en temps réel les élèves avec tuteur, les élèves en attente et les demandes de réattribution.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIntakeModal(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Nouvelle inscription / Famille &amp; Élève</span>
              </button>
            </div>

            {/* Segmented Status Pills */}
            <div className="flex flex-wrap gap-1.5 p-1 bg-[#F5F5F7] border border-[#E5E7EB] rounded-2xl w-full sm:w-fit">
              <button
                type="button"
                onClick={() => setRequestFilterTab('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  requestFilterTab === 'all'
                    ? 'bg-white text-[#111827] shadow-2xs border border-[#E5E7EB]'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Toutes ({requests.length})
              </button>
              <button
                type="button"
                onClick={() => setRequestFilterTab('unmatched')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  requestFilterTab === 'unmatched'
                    ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-400'
                    : 'text-slate-600 hover:text-amber-800 hover:bg-amber-50'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Sans tuteur ({countUnmatched})
              </button>
              <button
                type="button"
                onClick={() => setRequestFilterTab('matched')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  requestFilterTab === 'matched'
                    ? 'bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400'
                    : 'text-slate-600 hover:text-emerald-800 hover:bg-emerald-50'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Avec tuteur ({countMatched})
              </button>
              <button
                type="button"
                onClick={() => setRequestFilterTab('reassignment')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  requestFilterTab === 'reassignment'
                    ? 'bg-rose-100 text-rose-900 ring-1 ring-rose-400'
                    : 'text-rose-700 hover:bg-rose-50'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                Changement demandé ({countReassignment})
              </button>
            </div>

            {/* Search & Multi-Filters Toolbar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Nom, prénom, code ELV, ville..."
                    value={requestSearch}
                    onChange={(e) => setRequestSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
                  />
                </div>

                <select
                  value={requestSubjectFilter}
                  onChange={(e) => setRequestSubjectFilter(e.target.value)}
                  className={inputCls}
                >
                  <option value="ALL">Toutes les matières</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>

                {isNational && (
                  <select
                    value={requestIslandFilter}
                    onChange={(e) => setRequestIslandFilter(e.target.value)}
                    className={inputCls}
                  >
                    <option value="ALL">Toutes les îles</option>
                    <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                    <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                    <option value="MWALI">Mohéli (Mwali)</option>
                    <option value="FRANCE">Diaspora (France)</option>
                  </select>
                )}

                <select
                  value={requestLevelFilter}
                  onChange={(e) => setRequestLevelFilter(e.target.value)}
                  className={inputCls}
                >
                  <option value="ALL">Tous les niveaux scolaires</option>
                  <option value="PRIMAIRE">Primaire</option>
                  <option value="COLLEGE">Collège</option>
                  <option value="LYCEE">Lycée</option>
                </select>
              </div>

              {(requestSearch || requestSubjectFilter !== 'ALL' || requestIslandFilter !== 'ALL' || requestLevelFilter !== 'ALL') && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                  <span>{filteredRequests.length} demande(s) correspondent à vos filtres</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestSearch('');
                      setRequestSubjectFilter('ALL');
                      setRequestIslandFilter('ALL');
                      setRequestLevelFilter('ALL');
                    }}
                    className="text-[#0A6B74] font-bold hover:underline cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              )}
            </div>

            {/* Vue Mobile Cartes */}
            <div className="md:hidden space-y-3">
              {filteredRequests.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  Aucune demande d&apos;élève ne correspond aux critères sélectionnés.
                </div>
              ) : (
                filteredRequests.map((r) => {
                  const pairing = getPairingForRequest(r);
                  const reassignmentPending = isReassignment(r);
                  const matched = isMatched(r);

                  return (
                    <div
                      key={r.id}
                      className={`bg-white rounded-2xl border p-4 shadow-2xs space-y-3 ${
                        reassignmentPending ? 'border-l-4 border-l-amber-500 border-slate-200' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#12355B] text-sm">
                            {r.student_details?.first_name} {r.student_details?.last_name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {r.student_details?.grade} • {r.student_details?.school_level_display}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#F7FAFC] border border-slate-200 text-[#12355B]">
                          {r.student_details?.anonymous_code}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1">
                        <div>
                          <strong className="text-[#12355B]">Matières :</strong>{' '}
                          {r.subjects_details?.map((s) => s.name).join(', ') || 'Général'}
                        </div>
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {r.student_details?.city} ({r.student_details?.island_display?.split(' ')[0]})
                          </span>
                        </div>
                      </div>

                      <div>
                        {reassignmentPending ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 border border-rose-200">
                            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                            Changement de tuteur demandé
                          </span>
                        ) : matched ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              En binôme actif
                            </span>
                            {pairing?.volunteer_details && (
                              <p className="text-xs text-slate-600">
                                Tuteur : <strong className="text-[#12355B]">{pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}</strong>
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              Sans tuteur (En attente)
                            </span>
                            <p className="text-[11px] text-slate-500">Urgence : {r.urgency_display}</p>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                        {reassignmentPending ? (
                          <button
                            type="button"
                            onClick={() => openReassignForRequest(r)}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-bold cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Réassigner en priorité</span>
                          </button>
                        ) : matched ? (
                          <>
                            {pairing && (
                              <button
                                type="button"
                                onClick={() => setSelectedPairingForNotes(pairing)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF7F8] text-[#0A6B74] text-xs font-bold border border-[#0E7C86]/25 cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Échanges</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openReassignForRequest(r)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Changer</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openMatching(r)}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Trouver un bénévole</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Vue Desktop Tableau */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 w-full overflow-hidden shadow-2xs">
              <div className="w-full overflow-x-auto">
                <table className="w-full table-auto text-left text-xs sm:text-sm">
                  <thead className="bg-[#F7FAFC] text-[#12355B] uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3.5 px-4">Élève &amp; Code</th>
                      <th className="py-3.5 px-4">Niveau / Classe</th>
                      <th className="py-3.5 px-4">Matières &amp; Ville</th>
                      <th className="py-3.5 px-4">Statut d&apos;attribution</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredRequests.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                          Aucune demande d&apos;élève ne correspond aux critères sélectionnés.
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
                            className={`hover:bg-slate-50/80 transition-colors ${
                              reassignmentPending ? 'bg-amber-50/40 border-l-4 border-l-amber-500' : ''
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-bold text-[#12355B] text-sm">
                                {r.student_details?.first_name} {r.student_details?.last_name}
                              </div>
                              <div className="font-mono text-xs text-[#0A6B74] font-semibold mt-0.5">
                                {r.student_details?.anonymous_code}
                              </div>
                              {r.created_by_name && r.intake_channel && r.intake_channel !== 'ONLINE' && (
                                <div className="text-[10.5px] text-slate-500 mt-0.5">
                                  {r.intake_channel_display || r.intake_channel} • par {r.created_by_name}
                                </div>
                              )}
                            </td>

                            <td className="py-3.5 px-4">
                              <span className="font-semibold text-[#12355B]">{r.student_details?.grade}</span>
                              <span className="text-xs text-slate-500 block">
                                {r.student_details?.school_level_display}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 space-y-1">
                              <div className="font-medium text-[#12355B]">
                                {r.subjects_details?.map((s) => s.name).join(', ') || 'Général'}
                              </div>
                              <div className="text-xs text-slate-500 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                <span>
                                  Origine : {r.student_details?.origin_city_name || 'Non rattachée'}
                                  {r.student_details?.origin_island_name ? ` (${r.student_details.origin_island_name.split(' ')[0]})` : ''}
                                  {' • '}Rés. : {r.student_details?.city}
                                </span>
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
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    En binôme actif
                                  </span>
                                  {pairing?.volunteer_details && (
                                    <div className="text-xs text-slate-700">
                                      Tuteur : <strong className="text-[#12355B]">{pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}</strong>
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
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {canValidate && r.student_details?.registration_status === 'PENDING' && r.student_details?.origin_city && (
                                <button
                                  type="button"
                                  onClick={() => void handleValidateStudent(r.student_details.id, 'VALIDATED')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Valider origine</span>
                                </button>
                              )}
                              {reassignmentPending ? (
                                <button
                                  type="button"
                                  onClick={() => openReassignForRequest(r)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                  title="Réattribuer cet élève à un nouveau bénévole"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Réassigner en priorité</span>
                                </button>
                              ) : matched ? (
                                <div className="flex items-center justify-end gap-2">
                                  {pairing && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedPairingForNotes(pairing)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EAF7F8] text-[#0A6B74] hover:bg-[#d8f1f3] text-xs font-bold border border-[#0E7C86]/25 transition-colors cursor-pointer"
                                      title="Consulter le carnet de liaison"
                                    >
                                      <MessageSquare className="w-3.5 h-3.5" />
                                      <span>Échanges</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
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
                                  type="button"
                                  onClick={() => openMatching(r)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                  <span>Trouver un bénévole</span>
                                </button>
                              )}
                              </div>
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
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111827] flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#0A6B74]" />
                  <span>Vivier des Bénévoles &amp; Cartographie ({filteredVolunteers.length}/{volunteerProfiles.length})</span>
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5563] mt-0.5">
                  Filtrez par discipline, disponibilité ou statut et basculez entre cartes aérées et liste compacte.
                </p>
              </div>

              {/* Switcher Vue Cartes / Vue Liste compacte */}
              <div
                role="group"
                aria-label="Mode d'affichage du vivier"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] self-start sm:self-auto"
              >
                <button
                  type="button"
                  aria-pressed={volunteerViewMode === 'cards'}
                  onClick={() => setVolunteerViewMode('cards')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    volunteerViewMode === 'cards'
                      ? 'bg-white text-[#111827] border border-[#E5E7EB] shadow-2xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Cartes</span>
                </button>
                <button
                  type="button"
                  aria-pressed={volunteerViewMode === 'list'}
                  onClick={() => setVolunteerViewMode('list')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    volunteerViewMode === 'list'
                      ? 'bg-white text-[#111827] border border-[#E5E7EB] shadow-2xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Liste compacte</span>
                </button>
              </div>
            </div>

            {/* Barre de recherche + 3 filtres principaux + popover "Plus de filtres" */}
            <div className="bg-[#F5F5F7] p-3.5 rounded-2xl border border-[#E5E7EB] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                <div className="relative lg:col-span-4">
                  <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="Rechercher un bénévole"
                    placeholder="Nom, email, ville, études/profession..."
                    value={volunteerSearch}
                    onChange={(e) => setVolunteerSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E5E7EB] bg-white text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:border-[#0A6B74]"
                  />
                </div>

                <div className="lg:col-span-3">
                  <select
                    aria-label="Filtrer par matière"
                    value={volunteerSubjectFilter}
                    onChange={(e) => setVolunteerSubjectFilter(e.target.value)}
                    className={inputCls}
                  >
                    <option value="ALL">Toutes les matières</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    aria-label="Filtrer par disponibilité"
                    value={volunteerAvailabilityFilter}
                    onChange={(e) => setVolunteerAvailabilityFilter(e.target.value as any)}
                    className={inputCls}
                  >
                    <option value="ALL">Disponibilité</option>
                    <option value="AVAILABLE">Disponible (0 binôme)</option>
                    <option value="ASSIGNED">En binôme (1+)</option>
                  </select>
                </div>

                <div className="lg:col-span-2">
                  <select
                    aria-label="Filtrer par statut de vérification"
                    value={volunteerStatusFilter}
                    onChange={(e) => setVolunteerStatusFilter(e.target.value as any)}
                    className={inputCls}
                  >
                    <option value="ALL">Tous les statuts</option>
                    <option value="VERIFIED">Vérifiés</option>
                    <option value="PENDING">À valider</option>
                    <option value="REJECTED">Refusés</option>
                  </select>
                </div>

                {/* Popover "Plus de filtres" (Niveau & Île) */}
                <div className="relative lg:col-span-1 flex justify-end" ref={moreFiltersRef}>
                  <button
                    type="button"
                    aria-expanded={showMoreVolunteerFilters}
                    aria-haspopup="dialog"
                    onClick={() => setShowMoreVolunteerFilters((prev) => !prev)}
                    className={`w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeSecondaryVolunteerFilters > 0 || showMoreVolunteerFilters
                        ? 'bg-white border-[#0A6B74] text-[#0A6B74]'
                        : 'bg-white border-[#E5E7EB] text-[#111827] hover:bg-white/80'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span className="lg:hidden xl:inline">Plus de filtres</span>
                    {activeSecondaryVolunteerFilters > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#0A6B74] text-white text-[10px] font-bold">
                        {activeSecondaryVolunteerFilters}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMoreVolunteerFilters ? 'rotate-180' : ''}`} />
                  </button>

                  {showMoreVolunteerFilters && (
                    <div
                      role="dialog"
                      aria-label="Filtres secondaires du vivier"
                      className="absolute right-0 top-full mt-2 w-72 bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-[0_12px_32px_rgba(17,24,39,0.1)] z-30 space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                        <span className="text-xs font-bold text-[#111827]">Filtres complémentaires</span>
                        <button
                          type="button"
                          onClick={() => setShowMoreVolunteerFilters(false)}
                          className="text-xs text-[#4B5563] hover:text-[#111827] font-semibold cursor-pointer"
                        >
                          Fermer
                        </button>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                          Niveau d&apos;enseignement
                        </label>
                        <select
                          value={volunteerLevelFilter}
                          onChange={(e) => setVolunteerLevelFilter(e.target.value)}
                          className={inputCls}
                        >
                          <option value="ALL">Tous les niveaux</option>
                          <option value="PRIMAIRE">Primaire</option>
                          <option value="COLLEGE">Collège</option>
                          <option value="LYCEE">Lycée</option>
                          <option value="TOUS">Tous niveaux</option>
                        </select>
                      </div>

                      {isNational && (
                        <div>
                          <label className="block text-[11px] font-semibold text-[#4B5563] mb-1">
                            Île / localisation
                          </label>
                          <select
                            value={volunteerIslandFilter}
                            onChange={(e) => setVolunteerIslandFilter(e.target.value)}
                            className={inputCls}
                          >
                            <option value="ALL">Toutes les îles / diaspora</option>
                            <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                            <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                            <option value="MWALI">Mohéli (Mwali)</option>
                            <option value="FRANCE">Diaspora (France)</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {(volunteerSearch || volunteerSubjectFilter !== 'ALL' || volunteerLevelFilter !== 'ALL' || volunteerIslandFilter !== 'ALL' || volunteerAvailabilityFilter !== 'ALL' || volunteerStatusFilter !== 'ALL') && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] text-xs text-[#4B5563]">
                  <span>{filteredVolunteers.length} bénévole(s) correspondent à vos critères</span>
                  <button
                    type="button"
                    onClick={() => {
                      setVolunteerSearch('');
                      setVolunteerSubjectFilter('ALL');
                      setVolunteerLevelFilter('ALL');
                      setVolunteerIslandFilter('ALL');
                      setVolunteerAvailabilityFilter('ALL');
                      setVolunteerStatusFilter('ALL');
                    }}
                    className="text-[#0A6B74] font-semibold hover:underline cursor-pointer"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              )}
            </div>

            {filteredVolunteers.length === 0 ? (
              <div className="py-12 text-center text-xs sm:text-sm text-[#4B5563] bg-white rounded-2xl border border-[#E5E7EB]">
                Aucun bénévole ne correspond aux filtres de recherche.
              </div>
            ) : volunteerViewMode === 'list' ? (
              /* Vue Liste compacte sans cartes orphelines */
              <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden">
                <div className="w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F5F5F7] border-b border-[#E5E7EB] text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                        <th className="py-3 px-4">Bénévole</th>
                        <th className="py-3 px-4">Localisation &amp; Origine</th>
                        <th className="py-3 px-4">Matières &amp; Rythme</th>
                        <th className="py-3 px-4">Statut &amp; Charge</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {filteredVolunteers.map((p) => {
                        const activePairings = getVolunteerActivePairings(p.user);
                        const isAvailable = activePairings.length === 0;
                        return (
                          <tr key={p.id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-sm text-[#111827]">
                                {p.user_details?.first_name} {p.user_details?.last_name}
                              </div>
                              <div className="text-[11px] text-[#4B5563]">{p.user_details?.email}</div>
                            </td>
                            <td className="py-3 px-4 text-[#4B5563]">
                              <div className="font-medium text-[#111827]">
                                {p.user_details?.island_display} ({p.user_details?.city || 'Non précisé'})
                              </div>
                              {p.origin_city_name && (
                                <div className="text-[11px] text-[#4B5563]">
                                  Origine : {p.origin_city_name} {p.origin_verified ? '(Vérifiée)' : '(À valider)'}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-[#111827]">
                                {p.subjects_details?.map((s) => s.name).join(', ') || 'Toutes matières'}
                              </div>
                              <div className="text-[11px] text-[#4B5563]">
                                {p.levels_can_teach_display} &bull; {p.hours_per_week}h/sem.
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-wrap gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                    p.verification_status === 'VERIFIED'
                                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                      : p.verification_status === 'REJECTED'
                                        ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                                        : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                                  }`}
                                >
                                  {p.verification_status === 'VERIFIED'
                                    ? 'Vérifié'
                                    : p.verification_status === 'REJECTED'
                                      ? 'Refusé'
                                      : 'À valider'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                    isAvailable
                                      ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                      : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                                  }`}
                                >
                                  {isAvailable ? 'Disponible' : `${activePairings.length} binôme(s)`}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {p.verification_status === 'PENDING' ? (
                                <div className="inline-flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleValidateVolunteer(p.id, 'REJECTED')}
                                    className="px-2.5 py-1 rounded-lg border border-[#FECACA] bg-white text-[#991B1B] hover:bg-[#FEF2F2] text-xs font-semibold cursor-pointer"
                                  >
                                    Refuser
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleValidateVolunteer(p.id, 'VERIFIED')}
                                    className="px-3 py-1 rounded-lg bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    Valider
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-[#4B5563]">Dossier traité</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Cartes blanches aérées (identité + badges pastel, localisation/matières/rythme, pied d'action) */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {filteredVolunteers.map((p) => {
                  const activePairings = getVolunteerActivePairings(p.user);
                  const isAvailable = activePairings.length === 0;

                  return (
                    <article
                      key={p.id}
                      className="bg-white rounded-2xl border border-[#E5E7EB] p-5 flex flex-col justify-between gap-4 hover:border-[#D1D5DB] transition-colors"
                    >
                      {/* 1. Identité + badges pastel */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-base text-[#111827]">
                            {p.user_details?.first_name} {p.user_details?.last_name}
                          </h3>
                          <p className="text-xs text-[#4B5563] break-all">{p.user_details?.email}</p>
                        </div>

                        <div className="flex flex-wrap justify-end gap-1.5 shrink-0">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              p.verification_status === 'VERIFIED'
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : p.verification_status === 'REJECTED'
                                  ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                            }`}
                          >
                            {p.verification_status === 'VERIFIED'
                              ? 'Vérifié'
                              : p.verification_status === 'REJECTED'
                                ? 'Refusé'
                                : 'À valider'}
                          </span>

                          {p.origin_city_name && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                p.origin_verified
                                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                              }`}
                            >
                              Origine : {p.origin_city_name} {p.origin_verified ? '• Vérifiée' : '• À valider'}
                            </span>
                          )}

                          {isAvailable ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-[11px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              Disponible (0 élève)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] text-[11px] font-semibold">
                              <HeartHandshake className="w-3 h-3" />
                              En binôme ({activePairings.length})
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 2. Localisation / Matières / Rythme & Binômes */}
                      <div className="space-y-3">
                        {activePairings.length > 0 && (
                          <div className="text-[11px] text-[#111827] bg-[#EFF6FF] p-3 rounded-xl border border-[#BFDBFE] space-y-1.5">
                            <strong className="block text-[#1E40AF]">Élève(s) en accompagnement :</strong>
                            <div className="flex flex-wrap gap-1.5">
                              {activePairings.map((ap) => (
                                <span
                                  key={ap.id}
                                  className="font-semibold bg-white px-2.5 py-1 rounded-lg border border-[#BFDBFE] text-[#111827]"
                                >
                                  {ap.student_details?.first_name} {ap.student_details?.last_name} ({ap.student_details?.anonymous_code}) — {ap.subject_details?.name}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="space-y-2.5 text-xs text-[#4B5563] bg-[#F5F5F7] p-3.5 rounded-xl border border-[#E5E7EB]">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                            <span>
                              <strong className="text-[#111827]">Localisation :</strong> {p.user_details?.island_display} ({p.user_details?.city || 'Non précisé'})
                            </span>
                          </div>

                          <div>
                            <strong className="text-[#111827]">Matières :</strong>
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {p.subjects_details && p.subjects_details.length > 0 ? (
                                p.subjects_details.map((s) => (
                                  <span
                                    key={s.id}
                                    className="px-2 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[#111827] text-[11px] font-medium"
                                  >
                                    {s.name}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[#4B5563] italic">Toutes matières</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <GraduationCap className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                            <span>
                              <strong className="text-[#111827]">Niveaux :</strong> {p.levels_can_teach_display} &bull; <strong className="text-[#111827]">Rythme :</strong> {p.hours_per_week}h/semaine
                            </span>
                          </div>

                          <div className="flex items-start gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#4B5563] shrink-0 mt-0.5" />
                            <span>
                              <strong className="text-[#111827]">Disponibilités :</strong> {p.availabilities || 'Non renseignées'}
                            </span>
                          </div>

                          {p.profession_or_studies && (
                            <div className="flex items-center gap-1.5">
                              <Briefcase className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                              <span>
                                <strong className="text-[#111827]">Profil :</strong> {p.profession_or_studies}
                              </span>
                            </div>
                          )}

                          {p.experience && (
                            <div className="pt-2 text-[#4B5563] italic border-t border-[#E5E7EB]">
                              « {p.experience} »
                            </div>
                          )}
                        </div>
                      </div>

                      {/* 3. Pied d'action */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E7EB] text-xs">
                        <div className="flex items-center gap-1.5 text-[#0A6B74] font-semibold">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>Charte éthique signée</span>
                        </div>

                        {p.verification_status === 'PENDING' ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleValidateVolunteer(p.id, 'REJECTED')}
                              className="px-3 py-1.5 rounded-lg border border-[#FECACA] bg-white text-[#991B1B] hover:bg-[#FEF2F2] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Refuser
                            </button>
                            <button
                              type="button"
                              onClick={() => handleValidateVolunteer(p.id, 'VERIFIED')}
                              className="px-3.5 py-1.5 rounded-lg bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Valider le profil
                            </button>
                          </div>
                        ) : (
                          <span className="text-[#4B5563] text-xs font-medium">Dossier traité</span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Binômes & Carnet de liaison (F06, F11) */}
        {activeTab === 'pairings' && (
          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[#12355B] flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-[#0E7C86]" />
              <span>Binômes d&apos;accompagnement en cours ({pairings.length})</span>
            </h2>

            {/* Vue Mobile Cartes */}
            <div className="md:hidden space-y-3">
              {pairings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                  Aucun binôme enregistré pour le moment.
                </div>
              ) : (
                pairings.map((p) => {
                  const isReassign = p.status === 'REASSIGNMENT_REQUESTED';
                  return (
                    <div
                      key={p.id}
                      className={`bg-white rounded-2xl border p-4 shadow-2xs space-y-3 ${
                        isReassign ? 'border-l-4 border-l-rose-500 border-slate-200' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-[#12355B] text-sm">
                            {p.student_details?.first_name} {p.student_details?.last_name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.student_details?.grade} ({p.student_details?.school_level_display}) • {p.student_details?.city}, {p.student_details?.island_display}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#F7FAFC] border border-slate-200 text-[#12355B]">
                          {p.student_details?.anonymous_code}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 space-y-1">
                        <div>
                          <strong className="text-[#12355B]">Tuteur :</strong> {p.volunteer_details?.first_name} {p.volunteer_details?.last_name}
                        </div>
                        <div>
                          <strong className="text-[#12355B]">Discipline :</strong> {p.subject_details?.name} • {p.weekly_frequency}
                        </div>
                      </div>

                      <div>
                        {isReassign ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                              <AlertCircle className="w-3 h-3 text-rose-600" />
                              Changement demandé
                            </span>
                            {p.change_reason && (
                              <p className="text-[11px] text-rose-900 italic">« {p.change_reason} »</p>
                            )}
                          </div>
                        ) : (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                              p.status === 'ACTIVE'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {p.status_display}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForNotes(p)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#EAF7F8] text-[#0A6B74] text-xs font-bold border border-[#0E7C86]/25 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Échanges</span>
                        </button>
                        {(p.status === 'ACTIVE' || isReassign) && (
                          <button
                            type="button"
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
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                              isReassign
                                ? 'bg-[#0A6B74] text-white'
                                : 'bg-slate-100 text-[#12355B] border border-slate-200'
                            }`}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Réassigner</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Vue Desktop Tableau */}
            <div className="hidden md:block bg-white rounded-2xl border border-slate-200 w-full overflow-hidden shadow-2xs">
              <div className="w-full overflow-x-auto">
                <table className="w-full table-auto text-left text-xs sm:text-sm">
                  <thead className="bg-[#F7FAFC] text-[#12355B] uppercase text-[11px] font-bold tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3.5 px-4">Élève &amp; Code</th>
                      <th className="py-3.5 px-4">Tuteur Bénévole</th>
                      <th className="py-3.5 px-4">Discipline</th>
                      <th className="py-3.5 px-4">Rythme convenu</th>
                      <th className="py-3.5 px-4">Statut</th>
                      <th className="py-3.5 px-4 text-right">Actions &amp; Carnet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {pairings.map((p) => {
                      const isReassign = p.status === 'REASSIGNMENT_REQUESTED';
                      return (
                        <tr
                          key={p.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            isReassign ? 'bg-rose-50/40 border-l-4 border-l-rose-500' : ''
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#12355B]">
                              {p.student_details?.first_name} {p.student_details?.last_name}
                            </div>
                            <div className="text-xs text-slate-500">
                              <span className="font-mono font-semibold text-[#0A6B74]">{p.student_details?.anonymous_code}</span> • {p.student_details?.grade} ({p.student_details?.school_level_display}) • {p.student_details?.city}, {p.student_details?.island_display}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#12355B]">
                            {p.volunteer_details?.first_name} {p.volunteer_details?.last_name}
                          </td>
                          <td className="py-3.5 px-4">{p.subject_details?.name}</td>
                          <td className="py-3.5 px-4 text-slate-500">{p.weekly_frequency}</td>
                          <td className="py-3.5 px-4">
                            {isReassign ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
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
                                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                  p.status === 'ACTIVE'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {p.status_display}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedPairingForNotes(p)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF7F8] hover:bg-[#d8f1f3] text-[#0A6B74] text-xs font-bold border border-[#0E7C86]/25 transition-colors cursor-pointer"
                                title="Consulter les échanges"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Échanges</span>
                              </button>
                              {(p.status === 'ACTIVE' || isReassign) && (
                                <button
                                  type="button"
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
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                    isReassign
                                      ? 'bg-[#0A6B74] hover:bg-[#08565E] text-white'
                                      : 'bg-slate-100 hover:bg-slate-200 text-[#12355B] border border-slate-200'
                                  }`}
                                  title="Réassigner ce binôme à un nouveau bénévole"
                                >
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>{isReassign ? 'Réassigner en priorité' : 'Réassigner'}</span>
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
            <h2 className="font-display text-lg font-bold text-[#12355B] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#D95338]" />
              <span>Alertes opérationnelles &amp; Rappels ({activeAlerts.length} actives)</span>
            </h2>

            <div className="space-y-3">
              {alerts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs sm:text-sm text-slate-500">
                  Aucune alerte opérationnelle signalée.
                </div>
              ) : (
                alerts.map((alt) => (
                  <div
                    key={alt.id}
                    className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                      alt.is_resolved
                        ? 'bg-slate-50 border-slate-200 text-slate-500 opacity-75'
                        : 'bg-[#FFF4F1] border-[#F26B4F]/40 text-[#12355B]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                            alt.is_resolved
                              ? 'bg-slate-200 text-slate-600'
                              : 'bg-rose-100 text-[#D95338]'
                          }`}
                        >
                          {alt.severity_display}
                        </span>
                        <h3 className="font-bold text-sm text-[#12355B]">{alt.title}</h3>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5">{alt.description}</p>
                    </div>

                    {!alt.is_resolved && (
                      <button
                        type="button"
                        onClick={() => resolveAlert(alt.id)}
                        className="self-start sm:self-auto px-4 py-2 rounded-xl bg-white border border-rose-300 text-[#D95338] hover:bg-rose-50 text-xs font-bold shadow-2xs transition-colors shrink-0 cursor-pointer"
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
        {/* TAB 5: Retours de séances & prise de notes */}
        {activeTab === 'feedback' && <SessionFeedbackTab />}
        </DashboardSidebarLayout>
      </div>

      {/* MODAL 1 : Moteur de Correspondance & Attribution (F06) */}
      {activeRequest && (
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <span className="text-xs font-bold text-[#0A6B74] uppercase tracking-wide flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#0E7C86]" /> Moteur de correspondance intelligente
                  </span>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#12355B] mt-1">
                    Attribuer un bénévole à {activeRequest.student_details?.first_name} {activeRequest.student_details?.last_name} (
                    <span className="font-mono">{activeRequest.student_details?.anonymous_code}</span>)
                  </h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Matière : {activeRequest.subjects_details?.map((s) => s.name).join(', ')} • {activeRequest.student_details?.grade} ({activeRequest.student_details?.school_level_display}) • {activeRequest.student_details?.city}, {activeRequest.student_details?.island_display}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveRequest(null)}
                  aria-label="Fermer la fenêtre"
                  className="text-slate-400 hover:text-[#12355B] p-1.5 rounded-lg hover:bg-slate-100 font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {!matchingSuccess && (
                <div className="jm-apple-card-subtle p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
                      Périmètre de recherche des mentors
                    </span>
                    <div className="jm-apple-segmented" role="tablist" aria-label="Périmètre de recherche des mentors">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={matchingScope === 'same_city'}
                        onClick={() => {
                          setMatchingScope('same_city');
                          void fetchMatchingSuggestions(activeRequest, 'same_city');
                        }}
                        className={`jm-apple-segment ${
                          matchingScope === 'same_city' ? 'jm-apple-segment-active' : ''
                        }`}
                      >
                        Même ville
                      </button>
                      {(isNational || isIslandManager || canCrossTerritory) && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={matchingScope === 'same_island'}
                          onClick={() => {
                            setMatchingScope('same_island');
                            void fetchMatchingSuggestions(activeRequest, 'same_island');
                          }}
                          className={`jm-apple-segment ${
                            matchingScope === 'same_island' ? 'jm-apple-segment-active' : ''
                          }`}
                        >
                          Autres villes de l&apos;île
                        </button>
                      )}
                      {(isNational || canCrossTerritory) && (
                        <button
                          type="button"
                          role="tab"
                          aria-selected={matchingScope === 'all_islands'}
                          onClick={() => {
                            setMatchingScope('all_islands');
                            void fetchMatchingSuggestions(activeRequest, 'all_islands');
                          }}
                          className={`jm-apple-segment ${
                            matchingScope === 'all_islands' ? 'jm-apple-segment-active' : ''
                          }`}
                        >
                          Toutes les îles
                        </button>
                      )}
                    </div>
                  </div>
                  {matchingScope !== 'same_city' && !isNational && (
                    <input
                      type="text"
                      placeholder="Motif obligatoire pour affectation intercommunale / interinsulaire..."
                      value={crossTerritoryReason}
                      onChange={(e) => setCrossTerritoryReason(e.target.value)}
                      className="w-full jm-apple-input px-3.5 py-2 text-xs"
                    />
                  )}
                </div>
              )}

              {matchingSuccess ? (
                <div className="p-8 text-center space-y-3 bg-emerald-50 rounded-2xl border border-emerald-200">
                  <CheckCircle2 className="w-12 h-12 text-[#0E7C86] mx-auto" />
                  <h4 className="font-display text-lg font-bold text-[#12355B]">Binôme créé avec succès !</h4>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Le bénévole et la famille ont été notifiés de la mise en relation. Le bénévole pourra dès maintenant planifier les séances.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveRequest(null)}
                    className="mt-2 px-6 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              ) : loadingSuggestions ? (
                <div className="text-center py-12 text-sm text-slate-500">
                  Calcul des correspondances d&apos;affinité en cours...
                </div>
              ) : suggestions.length === 0 ? (
                <div className="text-center py-8 space-y-3 bg-[#F7FAFC] rounded-2xl border border-slate-200 p-6">
                  <p className="text-sm font-semibold text-[#12355B]">
                    Aucun bénévole disponible ne correspond actuellement à tous les critères.
                  </p>
                  <p className="text-xs text-slate-600">
                    Vous pouvez publier une mission d&apos;appel au bénévolat sur le site public pour susciter de nouvelles candidatures.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRequest(null);
                      setShowMissionModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Publier une mission pour cette demande</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wide block">
                    Candidats recommandés par score d&apos;adéquation :
                  </span>

                  <div className="space-y-3">
                    {suggestions.map((sug) => {
                      const isMaskedOutOfCommune = !isNational && Boolean(sug.is_cross_territory);
                      return (
                        <div
                          key={sug.volunteer_id}
                          className="jm-apple-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-bold text-sm" style={{ color: 'var(--jm-text)' }}>
                                {sug.volunteer_name}
                              </h4>
                              <span className="px-2.5 py-0.5 rounded-full jm-apple-badge-verified text-[11px] font-bold">
                                Score : {sug.score}/100
                              </span>
                              {sug.is_cross_territory && (
                                <span className="px-2.5 py-0.5 rounded-full jm-apple-badge-cross text-[10px] font-bold">
                                  {sug.assignment_scope === 'INTERISLAND' ? 'Interinsulaire' : 'Intercommunal'}
                                </span>
                              )}
                              {isMaskedOutOfCommune && (
                                <span className="px-2.5 py-0.5 rounded-full jm-apple-badge-pending text-[10px] font-semibold">
                                  Coordonnées protégées hors commune
                                </span>
                              )}
                            </div>

                            <div className="text-xs jm-apple-muted">
                              Origine : <strong style={{ color: 'var(--jm-text)' }}>{sug.origin_city_name || 'Non rattachée'}</strong>
                              {sug.origin_island_name ? ` (${sug.origin_island_name})` : ''} • Résidence : {sug.island} • Dispos : {sug.availabilities || 'Non renseigné'}
                            </div>

                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {sug.reasons.map((r, idx) => (
                                <span
                                  key={idx}
                                  className="px-2.5 py-0.5 rounded-full text-[10px] font-medium"
                                  style={{
                                    backgroundColor: 'var(--jm-surface-subtle)',
                                    border: '1px solid var(--jm-border)',
                                    color: 'var(--jm-text)',
                                  }}
                                >
                                  ✓ {r}
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => confirmPairing(sug)}
                            className="self-start sm:self-auto px-4 py-2 rounded-xl font-bold text-xs shadow-sm transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                            style={{ backgroundColor: 'var(--jm-accent)', color: 'var(--jm-accent-contrast)' }}
                          >
                            Valider ce binôme
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2 : Publier un appel au bénévolat (F04) */}
      {showMissionModal && (
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <span className="text-xs font-bold text-[#0A6B74] uppercase tracking-wide">
                    Diffusion publique
                  </span>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                    Publier une nouvelle mission bénévole
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    L&apos;appel sera visible sur la page publique « Missions » sans divulguer de données personnelles.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMissionModal(false)}
                  aria-label="Fermer la fenêtre"
                  className="text-slate-400 hover:text-[#12355B] p-1.5 rounded-lg hover:bg-slate-100 font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateMissionSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Titre de la mission *
                  </label>
                  <input
                    type="text"
                    required
                    value={missionForm.title}
                    onChange={(e) => setMissionForm({ ...missionForm, title: e.target.value })}
                    placeholder="Ex: Soutien en Mathématiques - Niveau Collège (3ème)"
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Matière *</label>
                    <select
                      value={missionForm.subject}
                      onChange={(e) => setMissionForm({ ...missionForm, subject: Number(e.target.value) })}
                      className={inputCls}
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Niveau scolaire *</label>
                    <input
                      type="text"
                      required
                      value={missionForm.school_level}
                      onChange={(e) => setMissionForm({ ...missionForm, school_level: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Île</label>
                    <select
                      value={missionForm.island}
                      onChange={(e) => setMissionForm({ ...missionForm, island: e.target.value })}
                      className={inputCls}
                    >
                      <option value="Grande Comore (Ngazidja)">Ngazidja</option>
                      <option value="Anjouan (Ndzuwani)">Ndzuwani</option>
                      <option value="Mohéli (Mwali)">Mwali</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Ville</label>
                    <input
                      type="text"
                      value={missionForm.city}
                      onChange={(e) => setMissionForm({ ...missionForm, city: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Format</label>
                    <select
                      value={missionForm.format}
                      onChange={(e) => setMissionForm({ ...missionForm, format: e.target.value })}
                      className={inputCls}
                    >
                      <option value="REMOTE">À distance</option>
                      <option value="IN_PERSON">Présentiel</option>
                      <option value="EITHER">Au choix</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Engagement horaire attendu
                  </label>
                  <input
                    type="text"
                    value={missionForm.expected_commitment}
                    onChange={(e) => setMissionForm({ ...missionForm, expected_commitment: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Description anonymisée des besoins *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={missionForm.description}
                    onChange={(e) => setMissionForm({ ...missionForm, description: e.target.value })}
                    placeholder="Décrivez les objectifs généraux sans divulguer l'identité de l'enfant..."
                    className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowMissionModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submittingMission}
                    className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow disabled:opacity-50 cursor-pointer"
                  >
                    {submittingMission ? 'Publication...' : 'Publier la mission'}
                  </button>
                </div>
              </form>
            </div>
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
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF7F8] text-[#0A6B74] text-xs font-semibold mb-1.5">
                    <UserCheck className="w-3.5 h-3.5" /> Passation de binôme
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                    Réattribuer l&apos;élève {reassignPairing.student_details?.first_name} {reassignPairing.student_details?.last_name} ({reassignPairing.student_details?.anonymous_code})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReassignPairing(null)}
                  aria-label="Fermer la fenêtre"
                  className="p-1 rounded-lg text-slate-400 hover:text-[#12355B] cursor-pointer"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 text-xs space-y-2">
                <div className="flex flex-wrap justify-between gap-2 text-slate-600">
                  <span>Tuteur actuel :</span>
                  <strong className="text-[#12355B]">
                    {reassignPairing.volunteer_details?.first_name} {reassignPairing.volunteer_details?.last_name}
                  </strong>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-600">
                  <span>Matière principale :</span>
                  <strong className="text-[#0A6B74]">{reassignPairing.subject_details?.name}</strong>
                </div>
                <p className="text-slate-500 pt-2 border-t border-slate-200 leading-relaxed italic">
                  Garantie d&apos;historique : toutes les séances et bilans de l&apos;ancien tuteur restent conservés dans les archives. Un nouveau binôme actif sera généré avec accès au livret de compétences de l&apos;élève.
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
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Nouveau bénévole tuteur *
                    </label>
                    <select
                      required
                      value={reassignForm.new_volunteer_id}
                      onChange={(e) => setReassignForm({ ...reassignForm, new_volunteer_id: Number(e.target.value) })}
                      className={inputCls}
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
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Motif de la réattribution *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Fin de disponibilité du bénévole, changement d'horaires, déménagement..."
                      value={reassignForm.reason}
                      onChange={(e) => setReassignForm({ ...reassignForm, reason: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Rythme convenu pour le nouveau tuteur
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: 1 séance de 1h30 par semaine"
                      value={reassignForm.weekly_frequency}
                      onChange={(e) => setReassignForm({ ...reassignForm, weekly_frequency: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setReassignPairing(null)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={submittingReassign || !reassignForm.new_volunteer_id}
                      className="px-5 py-2 rounded-xl bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-bold shadow disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{submittingReassign ? 'Transfert en cours...' : 'Valider la passation'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      <FamilyStudentIntakeModal
        isOpen={showIntakeModal}
        onClose={() => setShowIntakeModal(false)}
        onSuccess={() => void fetchData()}
        subjectsList={subjects}
      />
    </div>
  );
};
