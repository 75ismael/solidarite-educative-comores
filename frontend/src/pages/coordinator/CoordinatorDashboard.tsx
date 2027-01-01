import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { resolveUserAvatar } from '../../utils/avatar';
import { useAuth } from '../../context/AuthContext';
import { notifyError, notifySuccess } from '../../utils/errorBus';
import { downloadApiPdf } from '../../utils/downloadPdf';
import { SupportRequest, Pairing, VolunteerProfile, Alert, Subject, CityEntity, MentorType } from '../../types';
import { LiaisonNotebookModal } from '../../components/LiaisonNotebookModal';
import { FamilyStudentIntakeModal } from '../../components/FamilyStudentIntakeModal';
import { TerritorialBanner } from '../../components/TerritorialBanner';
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
  ChevronRight,
  Building2,
  FileText,
  Mail,
  Phone,
  Lock,
  X,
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
  const [territoryCities, setTerritoryCities] = useState<CityEntity[]>([]);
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
  const [requestCityFilter, setRequestCityFilter] = useState<string>('ALL');
  const [requestLevelFilter, setRequestLevelFilter] = useState<string>('ALL');

  // Filtres Tab 2 (Vivier Bénévoles & Compétences)
  const [volunteerSearch, setVolunteerSearch] = useState('');
  const [volunteerSubjectFilter, setVolunteerSubjectFilter] = useState<string>('ALL');
  const [volunteerLevelFilter, setVolunteerLevelFilter] = useState<string>('ALL');
  const [volunteerIslandFilter, setVolunteerIslandFilter] = useState<string>('ALL');
  const [volunteerAvailabilityFilter, setVolunteerAvailabilityFilter] = useState<'ALL' | 'AVAILABLE' | 'ASSIGNED'>('ALL');
  const [volunteerStatusFilter, setVolunteerStatusFilter] = useState<'ALL' | 'VERIFIED' | 'PENDING' | 'REJECTED'>('ALL');
  const [volunteerMentorTypeFilter, setVolunteerMentorTypeFilter] = useState<'ALL' | MentorType>('ALL');
  const [downloadingStatementId, setDownloadingStatementId] = useState<number | null>(null);
  const [volunteerViewMode, setVolunteerViewMode] = useState<'cards' | 'list'>('cards');
  const [showMoreVolunteerFilters, setShowMoreVolunteerFilters] = useState(false);
  const moreFiltersRef = useRef<HTMLDivElement | null>(null);
  const [selectedVolunteerDrawer, setSelectedVolunteerDrawer] = useState<VolunteerProfile | null>(null);
  const [selectedRequestDrawer, setSelectedRequestDrawer] = useState<SupportRequest | null>(null);
  const [drawerAssignRequestId, setDrawerAssignRequestId] = useState<number>(0);

  const fetchData = async () => {
    try {
      const [reqRes, pairRes, alertRes, volRes, subjRes, citiesRes] = await Promise.all([
        apiClient.get<SupportRequest[]>('/pedagogy/requests/'),
        apiClient.get<Pairing[]>('/matching/pairings/'),
        apiClient.get<Alert[]>('/safeguarding/alerts/'),
        apiClient.get<VolunteerProfile[]>('/volunteering/profiles/'),
        apiClient.get<Subject[]>('/pedagogy/subjects/'),
        apiClient.get<CityEntity[]>('/territories/cities/').catch(() => ({ data: [] })),
      ]);
      setRequests(extractResults<SupportRequest>(reqRes.data));
      setPairings(extractResults<Pairing>(pairRes.data));
      setAlerts(extractResults<Alert>(alertRes.data));
      setVolunteerProfiles(extractResults<VolunteerProfile>(volRes.data));
      setTerritoryCities(extractResults<CityEntity>(citiesRes.data));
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

  useEffect(() => {
    if (!selectedVolunteerDrawer && !selectedRequestDrawer) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedVolunteerDrawer(null);
        setSelectedRequestDrawer(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedVolunteerDrawer, selectedRequestDrawer]);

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
      setSelectedVolunteerDrawer((prev) =>
        prev && prev.id === profileId ? res.data : prev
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

  const isVolunteerMasked = (vp: VolunteerProfile): boolean => {
    if (isNational) return false;
    const municipalRestricted =
      scope?.level === 'MUNICIPAL' &&
      Array.isArray(scope.city_ids) &&
      scope.city_ids.length > 0 &&
      Boolean(vp.origin_city) &&
      !scope.city_ids.includes(Number(vp.origin_city));
    const missingContact = !vp.user_details?.email && !vp.user_details?.first_name;
    return municipalRestricted || missingContact;
  };

  const getVolunteerDisplayIdentity = (vp: VolunteerProfile) => {
    const masked = isVolunteerMasked(vp);
    const fullName =
      `${vp.user_details?.first_name || ''} ${vp.user_details?.last_name || ''}`.trim() ||
      vp.user_details?.username ||
      `Mentor #${vp.id}`;
    const citySuffix = vp.origin_city_name || vp.user_details?.city || 'Hors commune';
    const displayName = masked ? `Mentor protégé #${vp.id} (${citySuffix})` : fullName;
    const initials = masked
      ? 'MP'
      : fullName
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0] || '')
          .join('')
          .toUpperCase() || 'M';
    return { masked, displayName, initials };
  };

  const formatDistinctPersonName = (rawName?: string | null): string => {
    const trimmed = (rawName || '').trim();
    if (!trimmed) return '';
    const words = trimmed.split(/\s+/);
    if (words.length >= 2 && words.every((w) => w.toLowerCase() === words[0].toLowerCase())) {
      return words[0];
    }
    if (words.length >= 2 && words.length % 2 === 0) {
      const half = words.length / 2;
      const firstHalf = words.slice(0, half).join(' ');
      const secondHalf = words.slice(half).join(' ');
      if (firstHalf.toLowerCase() === secondHalf.toLowerCase()) {
        return firstHalf;
      }
    }
    return trimmed;
  };

  const ISLAND_SHORT_LABELS: Record<string, string> = {
    NGAZIDJA: 'Ngazidja',
    NDZUWANI: 'Ndzuwani',
    MWALI: 'Mwali',
    FRANCE: 'France',
  };

  const formatShortIslandName = (code?: string | null, display?: string | null): string => {
    const normalizedCode = (code || '').trim().toUpperCase();
    if (normalizedCode && ISLAND_SHORT_LABELS[normalizedCode]) {
      return ISLAND_SHORT_LABELS[normalizedCode];
    }
    const rawDisplay = (display || '').trim();
    if (!rawDisplay || rawDisplay.toLowerCase() === 'autre') return '';
    const parenMatch = rawDisplay.match(/\(([^)]+)\)/);
    if (parenMatch?.[1]) {
      return parenMatch[1].trim() === 'Diaspora' ? 'France' : parenMatch[1].trim();
    }
    return rawDisplay;
  };

  const getResidenceLabel = (student?: SupportRequest['student_details']): string => {
    if (!student) return 'Non précisée';
    const cityLabel = (student.current_city_name || student.city || '').trim();
    let islandLabel = formatShortIslandName(student.island, student.island_display);
    if (!islandLabel && cityLabel) {
      const matchedCity = territoryCities.find(
        (c) =>
          (student.current_city && c.id === student.current_city) ||
          c.name.trim().toLowerCase() === cityLabel.toLowerCase()
      );
      if (matchedCity) {
        islandLabel = formatShortIslandName(matchedCity.island_code, matchedCity.island_name);
      }
    }
    if (!cityLabel && !islandLabel) return 'Non précisée';
    if (cityLabel && islandLabel) return `${cityLabel} · ${islandLabel}`;
    return cityLabel || islandLabel;
  };

  const renderStudentTerritorySummary = (
    student?: SupportRequest['student_details'],
    nowrap = false
  ) => {
    const originIslandLabel = formatShortIslandName(
      student?.origin_island_code,
      student?.origin_island_name
    );
    const wrapCls = nowrap ? 'whitespace-nowrap' : '';
    return (
      <>
        {student?.origin_city_name ? (
          <span className={wrapCls}>
            Origine : <strong className="font-medium text-[#111827]">{student.origin_city_name}</strong>
            {originIslandLabel ? ` · ${originIslandLabel}` : ''}
          </span>
        ) : (
          <span className={`inline-flex items-center gap-1.5 ${wrapCls}`}>
            <span>Origine : Non rattachée</span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-[10.5px] font-semibold ${wrapCls}`}
            >
              À rattacher
            </span>
          </span>
        )}
        <span aria-hidden="true">&bull;</span>
        <span className={wrapCls}>Rés. : {getResidenceLabel(student)}</span>
      </>
    );
  };

  const availableRequestCities = (() => {
    const cityMap = new Map<string, string>();
    const addCity = (raw?: string | null) => {
      const clean = (raw || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!cityMap.has(key)) {
        cityMap.set(key, clean);
      }
    };

    for (const c of territoryCities) {
      if (c.is_active === false) continue;
      if (isIslandManager && Array.isArray(scope?.island_ids) && scope.island_ids.length > 0) {
        if (!scope.island_ids.includes(c.island)) continue;
      }
      if (requestIslandFilter !== 'ALL' && c.island_code !== requestIslandFilter) continue;
      addCity(c.name);
    }

    for (const r of requests) {
      const sd = r.student_details;
      if (!sd) continue;
      if (requestIslandFilter !== 'ALL') {
        const matchesIsland =
          sd.island === requestIslandFilter || sd.origin_island_code === requestIslandFilter;
        if (!matchesIsland) continue;
      }
      addCity(sd.origin_city_name);
      addCity(sd.current_city_name);
      addCity(sd.city);
    }

    return Array.from(cityMap.values()).sort((a, b) => a.localeCompare(b, 'fr'));
  })();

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
      const q = requestSearch.trim().toLowerCase();
      const sd = r.student_details;
      const code = sd?.anonymous_code?.toLowerCase() || '';
      const name = `${sd?.first_name || ''} ${sd?.last_name || ''}`.toLowerCase();
      const city = sd?.city?.toLowerCase() || '';
      const originCity = sd?.origin_city_name?.toLowerCase() || '';
      const currentCity = sd?.current_city_name?.toLowerCase() || '';
      const island = sd?.island?.toLowerCase() || '';
      const islandDisplay = sd?.island_display?.toLowerCase() || '';
      const originIsland = sd?.origin_island_name?.toLowerCase() || '';
      const originIslandCode = sd?.origin_island_code?.toLowerCase() || '';
      if (
        !code.includes(q) &&
        !name.includes(q) &&
        !city.includes(q) &&
        !originCity.includes(q) &&
        !currentCity.includes(q) &&
        !island.includes(q) &&
        !islandDisplay.includes(q) &&
        !originIsland.includes(q) &&
        !originIslandCode.includes(q)
      ) {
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
      const matchesIsland =
        r.student_details?.island === requestIslandFilter ||
        r.student_details?.origin_island_code === requestIslandFilter;
      if (!matchesIsland) return false;
    }

    if (requestCityFilter !== 'ALL') {
      const targetCity = requestCityFilter.trim().toLowerCase();
      const sd = r.student_details;
      const matchesCity =
        (sd?.origin_city_name || '').trim().toLowerCase() === targetCity ||
        (sd?.current_city_name || '').trim().toLowerCase() === targetCity ||
        (sd?.city || '').trim().toLowerCase() === targetCity;
      if (!matchesCity) return false;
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

    if (volunteerMentorTypeFilter !== 'ALL') {
      if ((vp.mentor_type || 'diplome_pro') !== volunteerMentorTypeFilter) return false;
    }

    return true;
  });

  const handleDownloadInstitutionalStatement = async (vp: VolunteerProfile) => {
    if (downloadingStatementId) return;
    setDownloadingStatementId(vp.id);
    try {
      await downloadApiPdf(
        `/volunteering/profiles/${vp.id}/institutional-statement/?export=pdf`,
        `attestation-engagement-mentor-${vp.id}.pdf`
      );
      notifySuccess("L'attestation d'engagement institutionnelle a été téléchargée.");
    } catch {
      notifyError("Impossible de générer l'attestation d'engagement (consentement révoqué ou accès refusé).");
    } finally {
      setDownloadingStatementId(null);
    }
  };

  const activeSecondaryVolunteerFilters =
    (volunteerLevelFilter !== 'ALL' ? 1 : 0) +
    (isNational && volunteerIslandFilter !== 'ALL' ? 1 : 0);

  const inputCls =
    'w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E5E7EB] bg-white text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:border-[#0A6B74] transition-colors';

  return (
    <div className="jm-coord-light min-h-screen bg-white text-[#111827] pb-16">
      {/* 1. En-tête compact sur une ligne (mode clair strict) */}
      <header className="bg-white border-b border-[#E5E7EB]">
        <div className="w-full px-3 sm:px-6 lg:px-8 py-3.5 sm:py-5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3.5 min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#111827] sm:whitespace-nowrap">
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

      <div className="w-full px-3 sm:px-6 lg:px-8 pt-4 sm:pt-5 space-y-4 sm:space-y-5">
        {/* Bandeau d'alerte persistant (non bloquant, non masquable tant qu'une alerte reste active) */}
        {activeAlerts.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            data-testid="persistent-alert-banner"
            className="rounded-2xl border border-[#FECACA] bg-[#FFF4F1] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#991B1B]">
                    {activeAlerts.length} alerte{activeAlerts.length > 1 ? 's' : ''} de suivi à traiter
                  </span>
                  {activeAlerts[0]?.severity_display && (
                    <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#991B1B] text-[10.5px] font-semibold">
                      {activeAlerts[0].severity_display}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#7F1D1D] truncate mt-0.5">
                  {activeAlerts[0]?.title}
                  {activeAlerts.length > 1 ? ` (+${activeAlerts.length - 1} autre${activeAlerts.length > 2 ? 's' : ''})` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
            >
              <span>Voir &amp; traiter</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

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
            <div className="bg-[#F5F5F7] p-3.5 rounded-2xl border border-[#E5E7EB] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <div className="relative sm:col-span-2 lg:col-span-4">
                  <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    aria-label="Rechercher un élève par nom, code ELV, île ou ville"
                    placeholder="Nom, prénom, code ELV, île, ville..."
                    value={requestSearch}
                    onChange={(e) => setRequestSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E5E7EB] bg-white text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:border-[#0A6B74]"
                  />
                </div>

                <select
                  aria-label="Filtrer les élèves par matière"
                  value={requestSubjectFilter}
                  onChange={(e) => setRequestSubjectFilter(e.target.value)}
                  className={`${inputCls} lg:col-span-2`}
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
                    aria-label="Filtrer les élèves par île"
                    value={requestIslandFilter}
                    onChange={(e) => {
                      setRequestIslandFilter(e.target.value);
                      setRequestCityFilter('ALL');
                    }}
                    className={`${inputCls} lg:col-span-2`}
                  >
                    <option value="ALL">Toutes les îles</option>
                    <option value="NGAZIDJA">Grande Comore (Ngazidja)</option>
                    <option value="NDZUWANI">Anjouan (Ndzuwani)</option>
                    <option value="MWALI">Mohéli (Mwali)</option>
                    <option value="FRANCE">Diaspora (France)</option>
                  </select>
                )}

                {(isNational || isIslandManager) && (
                  <select
                    aria-label="Filtrer les élèves par ville"
                    value={requestCityFilter}
                    onChange={(e) => setRequestCityFilter(e.target.value)}
                    className={`${inputCls} lg:col-span-2`}
                  >
                    <option value="ALL">Toutes les villes</option>
                    {availableRequestCities.map((cityName) => (
                      <option key={cityName} value={cityName}>
                        {cityName}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="Filtrer les élèves par niveau scolaire"
                  value={requestLevelFilter}
                  onChange={(e) => setRequestLevelFilter(e.target.value)}
                  className={`${inputCls} lg:col-span-2`}
                >
                  <option value="ALL">Tous les niveaux scolaires</option>
                  <option value="PRIMAIRE">Primaire</option>
                  <option value="COLLEGE">Collège</option>
                  <option value="LYCEE">Lycée</option>
                </select>
              </div>

              {(requestSearch ||
                requestSubjectFilter !== 'ALL' ||
                requestIslandFilter !== 'ALL' ||
                requestCityFilter !== 'ALL' ||
                requestLevelFilter !== 'ALL') && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                  <span>{filteredRequests.length} demande(s) correspondent à vos filtres</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRequestSearch('');
                      setRequestSubjectFilter('ALL');
                      setRequestIslandFilter('ALL');
                      setRequestCityFilter('ALL');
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
                      onClick={() => setSelectedRequestDrawer(r)}
                      className={`bg-white rounded-2xl border p-4 shadow-2xs space-y-3 cursor-pointer transition-colors ${
                        reassignmentPending
                          ? 'border-l-4 border-l-amber-500 border-[#E5E7EB]'
                          : selectedRequestDrawer?.id === r.id
                            ? 'border-[#0A6B74] bg-[#F5F5F7]/60'
                            : 'border-[#E5E7EB] hover:bg-[#F5F5F7]/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedRequestDrawer(r);
                            }}
                            aria-expanded={selectedRequestDrawer?.id === r.id}
                            aria-controls="student-request-drawer"
                            className="font-bold text-[#111827] text-sm text-left hover:text-[#0A6B74] cursor-pointer"
                          >
                            {r.student_details?.first_name} {r.student_details?.last_name}
                          </button>
                          <div className="text-xs text-[#4B5563]">
                            {r.student_details?.grade} &mdash; {r.student_details?.school_level_display}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#F5F5F7] border border-[#E5E7EB] text-[#0A6B74]">
                          {r.student_details?.anonymous_code}
                        </span>
                      </div>

                      <div className="text-xs text-[#4B5563] space-y-1">
                        <div>
                          <strong className="text-[#111827]">Matières :</strong>{' '}
                          {r.subjects_details?.map((s) => s.name).join(', ') || 'Général'}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                          {renderStudentTerritorySummary(r.student_details)}
                        </div>
                      </div>

                      <div>
                        {reassignmentPending ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Changement de tuteur demandé
                          </span>
                        ) : matched ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              En binôme actif
                            </span>
                            {pairing?.volunteer_details && (
                              <p className="text-xs text-[#4B5563]">
                                Tuteur : <strong className="text-[#111827]">{pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}</strong>
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                              <Clock className="w-3.5 h-3.5" />
                              Sans tuteur (En attente)
                            </span>
                            <p className="text-[11px] text-[#4B5563]">Urgence : {r.urgency_display}</p>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#E5E7EB] flex flex-wrap gap-2">
                        {reassignmentPending ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openReassignForRequest(r);
                            }}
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
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedPairingForNotes(pairing);
                                }}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF6FF] text-[#1E40AF] text-xs font-bold border border-[#BFDBFE] cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Échanges</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openReassignForRequest(r);
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5F5F7] text-[#111827] text-xs font-semibold border border-[#E5E7EB] cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Changer</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void openMatching(r);
                            }}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-bold cursor-pointer"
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

            {/* Vue Desktop Tableau compact (4 colonnes sans débordement, fiche au clic) */}
            <div className="hidden md:block bg-white rounded-2xl border border-[#E5E7EB] w-full overflow-hidden">
              <table className="w-full table-auto text-left text-xs sm:text-sm border-collapse">
                <thead className="bg-[#F5F5F7] text-[#4B5563] uppercase text-[11px] font-bold tracking-wider border-b border-[#E5E7EB]">
                  <tr>
                    <th className="py-3.5 px-4 whitespace-nowrap">Élève &amp; Code</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Niveau</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Territoire</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Statut &amp; Tuteur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[#4B5563]">
                  {filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-xs text-[#4B5563]">
                        Aucune demande d&apos;élève ne correspond aux critères sélectionnés.
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map((r) => {
                      const pairing = getPairingForRequest(r);
                      const reassignmentPending = isReassignment(r);
                      const matched = isMatched(r);
                      const isRowSelected = selectedRequestDrawer?.id === r.id;
                      const originIslandLabel = formatShortIslandName(
                        r.student_details?.origin_island_code,
                        r.student_details?.origin_island_name
                      );

                      return (
                        <tr
                          key={r.id}
                          onClick={() => setSelectedRequestDrawer(r)}
                          className={`cursor-pointer transition-colors ${
                            isRowSelected
                              ? 'bg-[#F5F5F7]'
                              : reassignmentPending
                                ? 'bg-[#FFFBEB]/60 hover:bg-[#FFFBEB]'
                                : 'bg-white hover:bg-[#F5F5F7]/70'
                          }`}
                        >
                          <td className="py-3.5 px-4 align-top">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRequestDrawer(r);
                              }}
                              aria-expanded={isRowSelected}
                              aria-controls="student-request-drawer"
                              className="font-bold text-[#111827] text-sm text-left hover:text-[#0A6B74] transition-colors cursor-pointer block truncate max-w-full focus-visible:outline-2 focus-visible:outline-[#0A6B74] rounded"
                            >
                              {r.student_details?.first_name} {r.student_details?.last_name}
                            </button>
                            <div className="font-mono text-xs text-[#0A6B74] font-semibold mt-0.5 truncate">
                              {r.student_details?.anonymous_code}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-top whitespace-nowrap">
                            <span className="font-semibold text-[#111827] whitespace-nowrap">
                              {r.student_details?.grade}
                              {r.student_details?.school_level_display
                                ? ` — ${r.student_details.school_level_display}`
                                : ''}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 align-top space-y-1 text-xs text-[#4B5563]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <MapPin className="w-3 h-3 text-[#4B5563] shrink-0" />
                              {r.student_details?.origin_city_name ? (
                                <span className="truncate">
                                  Origine :{' '}
                                  <strong className="font-medium text-[#111827]">
                                    {r.student_details.origin_city_name}
                                  </strong>
                                  {originIslandLabel ? ` · ${originIslandLabel}` : ''}
                                </span>
                              ) : (
                                <span className="inline-flex flex-wrap items-center gap-1.5">
                                  <span>Origine : Non rattachée</span>
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-[10.5px] font-semibold whitespace-nowrap">
                                    À rattacher
                                  </span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#4B5563] truncate pl-4">
                              Rés. : {getResidenceLabel(r.student_details)}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-top">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                {reassignmentPending ? (
                                  <>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] whitespace-nowrap">
                                      <AlertCircle className="w-3 h-3 shrink-0" />
                                      Changement demandé
                                    </span>
                                    {pairing?.volunteer_details && (
                                      <div className="text-xs text-[#4B5563] truncate">
                                        {pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}
                                      </div>
                                    )}
                                  </>
                                ) : matched ? (
                                  <>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] whitespace-nowrap">
                                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                                      En binôme actif
                                    </span>
                                    {pairing?.volunteer_details && (
                                      <div className="text-xs text-[#111827] font-medium truncate">
                                        {pairing.volunteer_details.first_name} {pairing.volunteer_details.last_name}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] whitespace-nowrap">
                                      <Clock className="w-3 h-3 shrink-0" />
                                      Sans tuteur
                                    </span>
                                    <div className="text-[11px] text-[#4B5563] truncate">
                                      Urgence : <span className="font-medium text-[#111827]">{r.urgency_display}</span>
                                    </div>
                                  </>
                                )}
                              </div>
                              <ChevronRight className="w-4 h-4 text-[#9CA3AF] shrink-0" />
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
                <div className="relative lg:col-span-3">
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

                <div className="lg:col-span-2">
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
                    aria-label="Filtrer par type de mentor"
                    value={volunteerMentorTypeFilter}
                    onChange={(e) => setVolunteerMentorTypeFilter(e.target.value as any)}
                    className={inputCls}
                  >
                    <option value="ALL">Tous types de mentors</option>
                    <option value="pair_eleve">Pair / Élève mentor</option>
                    <option value="etudiant">Étudiant·e</option>
                    <option value="diplome_pro">Diplômé·e / Actif·ve</option>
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

              {(volunteerSearch || volunteerSubjectFilter !== 'ALL' || volunteerMentorTypeFilter !== 'ALL' || volunteerLevelFilter !== 'ALL' || volunteerIslandFilter !== 'ALL' || volunteerAvailabilityFilter !== 'ALL' || volunteerStatusFilter !== 'ALL') && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB] text-xs text-[#4B5563]">
                  <span>{filteredVolunteers.length} bénévole(s) correspondent à vos critères</span>
                  <button
                    type="button"
                    onClick={() => {
                      setVolunteerSearch('');
                      setVolunteerSubjectFilter('ALL');
                      setVolunteerMentorTypeFilter('ALL');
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
              /* Vue Liste compacte : avatar/initiales + nom + 1-2 badges + résumé court */
              <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden divide-y divide-[#E5E7EB]">
                {filteredVolunteers.map((p) => {
                  const activePairings = getVolunteerActivePairings(p.user);
                  const isAvailable = activePairings.length === 0;
                  const { masked, displayName, initials } = getVolunteerDisplayIdentity(p);
                  const isSelected = selectedVolunteerDrawer?.id === p.id;
                  const summaryText = `${activePairings.length} binôme${activePairings.length > 1 ? 's' : ''} · ${p.hours_per_week}h/sem`;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedVolunteerDrawer(p);
                        setDrawerAssignRequestId(requests.find(isUnmatched)?.id || 0);
                      }}
                      aria-expanded={isSelected}
                      aria-controls="volunteer-detail-drawer"
                      className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0A6B74] ${
                        isSelected ? 'bg-[#F5F5F7]' : 'bg-white hover:bg-[#F5F5F7]/70'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {!masked && p.user_details?.avatar_display ? (
                          <img
                            src={resolveUserAvatar(p.user_details)}
                            alt={displayName}
                            className="w-9 h-9 rounded-full object-cover object-top border border-[#E5E7EB] bg-[#F5F5F7] shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-bold flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#111827] truncate" title={displayName}>
                            {displayName}
                          </div>
                          <div className="text-xs text-[#4B5563] truncate">{summaryText}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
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

                        {masked ? (
                          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-[11px] font-semibold">
                            <Lock className="w-3 h-3" />
                            Protégé
                          </span>
                        ) : (
                          <span
                            className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              isAvailable
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                            }`}
                          >
                            {isAvailable ? 'Disponible' : 'En binôme'}
                          </span>
                        )}

                        <ChevronRight className="w-4 h-4 text-[#4B5563]" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Cartes compactes ("nom + statut essentiel") ouvrant le tiroir latéral au clic */
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {filteredVolunteers.map((p) => {
                  const activePairings = getVolunteerActivePairings(p.user);
                  const isAvailable = activePairings.length === 0;
                  const { masked, displayName, initials } = getVolunteerDisplayIdentity(p);
                  const isSelected = selectedVolunteerDrawer?.id === p.id;
                  const summaryText = `${activePairings.length} binôme${activePairings.length > 1 ? 's' : ''} · ${p.hours_per_week}h/sem`;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedVolunteerDrawer(p);
                        setDrawerAssignRequestId(requests.find(isUnmatched)?.id || 0);
                      }}
                      aria-expanded={isSelected}
                      aria-controls="volunteer-detail-drawer"
                      className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-[#0A6B74] ${
                        isSelected
                          ? 'bg-[#F5F5F7] border-[#0A6B74] ring-1 ring-[#0A6B74]/25'
                          : 'bg-white border-[#E5E7EB] hover:border-[#0A6B74]/60 hover:bg-[#F5F5F7]/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {!masked && p.user_details?.avatar_display ? (
                          <img
                            src={resolveUserAvatar(p.user_details)}
                            alt={displayName}
                            className="w-11 h-11 rounded-full object-cover object-top border border-[#E5E7EB] bg-[#F5F5F7] shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-sm font-bold flex items-center justify-center shrink-0">
                            {initials}
                          </div>
                        )}

                        <div className="min-w-0 space-y-1">
                          <h3 className="font-display font-bold text-sm text-[#111827] truncate" title={displayName}>
                            {displayName}
                          </h3>

                          <div className="flex flex-wrap items-center gap-1.5">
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

                            {masked ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-[11px] font-semibold">
                                <Lock className="w-2.5 h-2.5" />
                                Protégé
                              </span>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  isAvailable
                                    ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                    : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                                }`}
                              >
                                {isAvailable ? 'Disponible' : 'En binôme'}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-[#4B5563]">{summaryText}</p>
                        </div>
                      </div>

                      <ChevronRight className="w-4 h-4 text-[#4B5563] shrink-0" />
                    </button>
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

      {/* TIROIR LATÉRAL DE DÉTAILS ÉLÈVE & DEMANDE */}
      {selectedRequestDrawer && (() => {
        const r = requests.find((item) => item.id === selectedRequestDrawer.id) || selectedRequestDrawer;
        const sd = r.student_details;
        const pairing = getPairingForRequest(r);
        const reassignmentPending = isReassignment(r);
        const matched = isMatched(r);
        const creatorDisplay = formatDistinctPersonName(r.created_by_name);
        const originIslandLabel = formatShortIslandName(sd?.origin_island_code, sd?.origin_island_name);
        const allSubjects = r.subjects_details?.map((s) => s.name) || [];

        return (
          <div
            data-testid="student-drawer-backdrop"
            className="fixed inset-x-0 bottom-0 z-30 flex justify-end backdrop-blur-[2px]"
            style={{
              top: 'var(--navbar-height, 74px)',
              height: 'calc(100vh - var(--navbar-height, 74px))',
              backgroundColor: 'rgba(15, 23, 42, 0.25)',
            }}
            onClick={() => setSelectedRequestDrawer(null)}
          >
            <aside
              id="student-request-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="student-drawer-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg h-full bg-white border-l border-[#E5E7EB] shadow-[0_12px_40px_rgba(17,24,39,0.16)] flex flex-col justify-between overflow-hidden"
            >
              {/* En-tête du tiroir */}
              <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#F5F5F7] flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-[#0A6B74]">
                      {sd?.anonymous_code}
                    </span>
                    <span className="text-xs font-semibold text-[#4B5563]">
                      {sd?.grade}
                      {sd?.school_level_display ? ` — ${sd.school_level_display}` : ''}
                    </span>
                  </div>
                  <h2
                    id="student-drawer-title"
                    className="font-display text-base sm:text-lg font-bold text-[#111827] leading-snug break-words"
                  >
                    {sd?.first_name} {sd?.last_name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {reassignmentPending ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]">
                        <AlertCircle className="w-3 h-3" />
                        Changement de tuteur demandé
                      </span>
                    ) : matched ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                        <CheckCircle2 className="w-3 h-3" />
                        En binôme actif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                        <Clock className="w-3 h-3" />
                        Sans tuteur (En attente)
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-white border border-[#E5E7EB] text-[11px] font-medium text-[#4B5563]">
                      Urgence : {r.urgency_display}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedRequestDrawer(null)}
                  aria-label="Fermer la fiche élève"
                  className="p-2 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] hover:bg-[#F5F5F7] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Contenu scrollable */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                {/* 1. Matières & Besoins pédagogiques */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Matières &amp; besoins pédagogiques
                  </h3>
                  <div className="p-3.5 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] space-y-3 text-[#4B5563]">
                    <div>
                      <span className="text-[11px] font-semibold text-[#111827] block mb-1.5">
                        Toutes les matières demandées
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {allSubjects.length > 0 ? (
                          allSubjects.map((subjName, idx) => (
                            <span
                              key={`${subjName}-${idx}`}
                              className="px-2.5 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[#111827] text-[11px] font-medium"
                            >
                              {subjName}
                            </span>
                          ))
                        ) : (
                          <span className="font-medium text-[#111827]">Général</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Format souhaité</span>
                        <span>{r.format_preference_display || r.format_preference || 'Non précisé'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Disponibilités</span>
                        <span>{r.availabilities || 'Non renseignées'}</span>
                      </div>
                    </div>

                    {r.difficulties_description && (
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Difficultés signalées</span>
                        <p className="mt-0.5 leading-relaxed">{r.difficulties_description}</p>
                      </div>
                    )}

                    {r.pedagogical_goals && (
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Objectifs</span>
                        <p className="mt-0.5 leading-relaxed">{r.pedagogical_goals}</p>
                      </div>
                    )}
                  </div>
                </section>

                {/* 2. Origine & Résidence */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Origine territoriale &amp; Résidence actuelle
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-white border border-[#E5E7EB] space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase text-[#4B5563]">Ville d&apos;origine</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            sd?.origin_city_name
                              ? sd?.registration_status === 'PENDING'
                                ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                                : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                          }`}
                        >
                          {sd?.origin_city_name
                            ? sd?.registration_status === 'PENDING'
                              ? 'À valider'
                              : 'Rattachée'
                            : 'À rattacher'}
                        </span>
                      </div>
                      <div className="font-semibold text-[#111827]">
                        {sd?.origin_city_name || 'Non rattachée'}
                      </div>
                      {originIslandLabel && (
                        <div className="text-[11px] text-[#4B5563]">{originIslandLabel}</div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] space-y-1">
                      <span className="text-[10px] font-bold uppercase text-[#4B5563] block">
                        Résidence actuelle
                      </span>
                      <div className="font-semibold text-[#111827]">
                        {getResidenceLabel(sd)}
                      </div>
                      {sd?.island_display && (
                        <div className="text-[11px] text-[#4B5563]">{sd.island_display}</div>
                      )}
                    </div>
                  </div>
                </section>

                {/* 3. Canal d'inscription */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Canal d&apos;inscription
                  </h3>
                  <div className="p-3.5 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-[#111827]">
                    <span className="font-semibold">
                      {r.intake_channel_display || (r.intake_channel && r.intake_channel !== 'ONLINE' ? r.intake_channel : 'Inscription en ligne')}
                    </span>
                    {creatorDisplay && (
                      <span className="text-[#4B5563]">
                        Enregistré par <strong className="text-[#111827]">{creatorDisplay}</strong>
                      </span>
                    )}
                  </div>
                </section>

                {/* 4. Suivi & Tuteur */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Tuteur &amp; Binôme
                  </h3>
                  {pairing ? (
                    <div className="p-3.5 rounded-xl bg-white border border-[#E5E7EB] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827] text-sm">
                          {pairing.volunteer_details?.first_name} {pairing.volunteer_details?.last_name}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                          {pairing.status_display || 'Actif'}
                        </span>
                      </div>
                      {pairing.weekly_frequency && (
                        <div className="text-[#4B5563]">
                          Rythme des séances : <strong className="text-[#111827]">{pairing.weekly_frequency}</strong>
                        </div>
                      )}
                      {(pairing.change_reason || r.change_reason) && (
                        <div className="text-[11px] text-[#991B1B] bg-[#FEF2F2] p-2.5 rounded-xl border border-[#FECACA] leading-snug">
                          <strong>Motif de changement :</strong> « {pairing.change_reason || r.change_reason} »
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]">
                      Aucun tuteur attribué pour le moment.
                    </div>
                  )}
                </section>
              </div>

              {/* Pied d'actions du tiroir élève */}
              <div className="p-4 sm:p-5 border-t border-[#E5E7EB] bg-[#F5F5F7] flex flex-wrap items-center gap-2 text-xs shrink-0">
                {canValidate && sd?.registration_status === 'PENDING' && sd?.origin_city && (
                  <button
                    type="button"
                    onClick={() => void handleValidateStudent(sd.id, 'VALIDATED')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Valider origine</span>
                  </button>
                )}

                {reassignmentPending ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRequestDrawer(null);
                      openReassignForRequest(r);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Réassigner en priorité</span>
                  </button>
                ) : matched ? (
                  <>
                    {pairing && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRequestDrawer(null);
                          setSelectedPairingForNotes(pairing);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFF6FF] text-[#1E40AF] hover:bg-[#DBEAFE] font-semibold border border-[#BFDBFE] cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Échanges</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRequestDrawer(null);
                        openReassignForRequest(r);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#111827] hover:bg-[#F5F5F7] font-semibold border border-[#E5E7EB] cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Changer</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRequestDrawer(null);
                      void openMatching(r);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Trouver un bénévole</span>
                  </button>
                )}
              </div>
            </aside>
          </div>
        );
      })()}

      {/* TIROIR LATÉRAL DE DÉTAILS BÉNÉVOLE */}
      {selectedVolunteerDrawer && (() => {
        const vp = selectedVolunteerDrawer;
        const activePairings = getVolunteerActivePairings(vp.user);
        const isAvailable = activePairings.length === 0;
        const { masked, displayName, initials } = getVolunteerDisplayIdentity(vp);
        const unmatchedRequestsList = requests.filter(isUnmatched);
        const chosenAssignRequest =
          unmatchedRequestsList.find((r) => r.id === drawerAssignRequestId) ||
          unmatchedRequestsList[0] ||
          null;
        const officeCityLabel =
          vp.origin_city_name || vp.user_details?.city || vp.user_details?.island_display || 'coordination';
        const hasUnassignedOriginWhileVerified =
          vp.verification_status === 'VERIFIED' && !vp.origin_city && !vp.origin_city_name;
        const canAssignButtonActive = isAvailable && !masked;

        return (
          <div
            data-testid="volunteer-drawer-backdrop"
            className="fixed inset-x-0 bottom-0 z-30 flex justify-end backdrop-blur-[2px]"
            style={{
              top: 'var(--navbar-height, 74px)',
              height: 'calc(100vh - var(--navbar-height, 74px))',
              backgroundColor: 'rgba(15, 23, 42, 0.25)',
            }}
            onClick={() => setSelectedVolunteerDrawer(null)}
          >
            <aside
              id="volunteer-detail-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="volunteer-drawer-title"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg h-full bg-white border-l border-[#E5E7EB] shadow-[0_12px_40px_rgba(17,24,39,0.16)] flex flex-col justify-between overflow-hidden"
            >
              {/* En-tête du tiroir */}
              <div className="px-5 py-4 border-b border-[#E5E7EB] bg-[#F5F5F7] flex items-start justify-between gap-3 shrink-0">
                <div className="flex items-start gap-3 min-w-0">
                  {!masked && vp.user_details?.avatar_display ? (
                    <img
                      src={resolveUserAvatar(vp.user_details)}
                      alt={displayName}
                      className="w-12 h-12 rounded-full object-cover object-top border border-[#E5E7EB] bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-sm font-bold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 id="volunteer-drawer-title" className="font-display text-base sm:text-lg font-bold text-[#111827] leading-snug break-words">
                      {displayName}
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          vp.verification_status === 'VERIFIED'
                            ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                            : vp.verification_status === 'REJECTED'
                              ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                        }`}
                      >
                        {vp.verification_status === 'VERIFIED'
                          ? 'Vérifié'
                          : vp.verification_status === 'REJECTED'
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
                        {isAvailable ? 'Disponible (0 binôme)' : `${activePairings.length} binôme(s)`}
                      </span>
                      {masked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] text-[11px] font-semibold">
                          <Lock className="w-3 h-3" />
                          Hors commune
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedVolunteerDrawer(null)}
                  aria-label="Fermer la fiche bénévole"
                  className="p-2 rounded-full bg-white border border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] hover:bg-[#F5F5F7] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Contenu scrollable du tiroir */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                {/* 1. Identité & Contact (respecte le masquage hors commune) */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Identité &amp; Coordonnées
                  </h3>
                  {masked ? (
                    <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] flex items-start gap-2.5">
                      <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="font-semibold">Coordonnées personnelles protégées hors commune</div>
                        <p className="text-[11px]">
                          Le nom complet, l&apos;e-mail et le téléphone ne sont visibles que par le bureau territorial d&apos;origine ou l&apos;administration nationale.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] space-y-2 text-[#111827]">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                        <span className="break-all font-medium">{vp.user_details?.email || 'Non renseigné'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                        <span className="font-medium">{vp.user_details?.phone || 'Téléphone non renseigné'}</span>
                      </div>
                      {vp.profession_or_studies && (
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                          <span>{vp.profession_or_studies}</span>
                        </div>
                      )}
                    </div>
                  )}
                </section>

                {/* 2. Origine vs Résidence */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Origine territoriale &amp; Résidence actuelle
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-white border border-[#E5E7EB] space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-bold uppercase text-[#4B5563]">Ville d&apos;origine</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            vp.origin_verified
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                          }`}
                        >
                          {vp.origin_verified ? 'Vérifiée' : 'À valider'}
                        </span>
                      </div>
                      <div className="font-semibold text-[#111827]">
                        {vp.origin_city_name || 'Non rattachée'}
                      </div>
                      {vp.origin_island_name && (
                        <div className="text-[11px] text-[#4B5563]">{vp.origin_island_name}</div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] space-y-1">
                      <span className="text-[10px] font-bold uppercase text-[#4B5563] block">
                        Résidence actuelle
                      </span>
                      <div className="font-semibold text-[#111827]">
                        {vp.current_city_name || vp.user_details?.city || 'Non précisée'}
                      </div>
                      <div className="text-[11px] text-[#4B5563]">
                        {vp.user_details?.island_display || 'Localisation non précisée'}
                      </div>
                    </div>
                  </div>
                  {hasUnassignedOriginWhileVerified && (
                    <p className="text-[11px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                      Profil vérifié avec ville d&apos;origine non rattachée : rattachement territorial à compléter.
                    </p>
                  )}
                </section>

                {/* 3. Matières, Niveaux, Disponibilités & Charte */}
                <section className="space-y-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Matières, disponibilités &amp; engagement
                  </h3>
                  <div className="p-3.5 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] space-y-3 text-[#4B5563]">
                    <div>
                      <span className="text-[11px] font-semibold text-[#111827] block mb-1.5">Matières enseignées</span>
                      <div className="flex flex-wrap gap-1.5">
                        {vp.subjects_details && vp.subjects_details.length > 0 ? (
                          vp.subjects_details.map((s) => (
                            <span
                              key={s.id}
                              className="px-2.5 py-0.5 rounded-md bg-white border border-[#E5E7EB] text-[#111827] text-[11px] font-medium"
                            >
                              {s.name}
                            </span>
                          ))
                        ) : (
                          <span className="italic">Toutes matières</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Profil de mentorat</span>
                        <span className="font-medium text-[#111827]">
                          {vp.mentor_type_display || 'Diplômé·e / Actif·ve'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Établissement</span>
                        {vp.institution_name ? (
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[#111827]">{vp.institution_name}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                                vp.institution_verified
                                  ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                  : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                              }`}
                            >
                              {vp.institution_verified ? 'Vérifié' : 'Non vérifié'}
                            </span>
                          </span>
                        ) : (
                          <span>Non renseigné</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Niveaux &amp; Rythme</span>
                        <span>{vp.levels_can_teach_display} &bull; {vp.hours_per_week}h/semaine</span>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-[#111827] block">Langues</span>
                        <span>{vp.languages || 'Français, Shicomori'}</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] font-semibold text-[#111827] block">Disponibilités</span>
                      <span>{vp.availabilities || 'Non renseignées'}</span>
                    </div>

                    {vp.experience && (
                      <div className="pt-2 border-t border-[#E5E7EB] italic">
                        « {vp.experience} »
                      </div>
                    )}

                    <div className="pt-2 border-t border-[#E5E7EB] flex items-center gap-1.5 font-semibold text-[#065F46]">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>
                        {vp.user_details?.safeguarding_signed === false
                          ? 'Charte éthique en attente de signature'
                          : 'Charte éthique & protection des mineurs signée'}
                      </span>
                    </div>
                  </div>
                </section>

                {/* 4. Élève(s) accompagné(s) */}
                <section className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    Élève(s) accompagné(s) ({activePairings.length})
                  </h3>
                  {activePairings.length === 0 ? (
                    <div className="p-3 rounded-xl bg-white border border-[#E5E7EB] text-[#4B5563]">
                      Aucun binôme actif pour le moment.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {activePairings.map((ap) => (
                        <div
                          key={ap.id}
                          className="p-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#111827] truncate">
                              {ap.student_details?.first_name} {ap.student_details?.last_name} ({ap.student_details?.anonymous_code})
                            </div>
                            <div className="text-[11px] text-[#1E40AF]">
                              {ap.subject_details?.name} &bull; {ap.weekly_frequency}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedVolunteerDrawer(null);
                              setSelectedPairingForNotes(ap);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#BFDBFE] text-[#1E40AF] text-[11px] font-semibold hover:bg-[#EFF6FF] cursor-pointer shrink-0"
                          >
                            Carnet
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Pied d'actions du tiroir : Attribuer un élève en tête, puis Dossier et Contacter le bureau */}
              <div className="p-4 sm:p-5 border-t border-[#E5E7EB] bg-[#F5F5F7] space-y-3 text-xs shrink-0">
                {canAssignButtonActive && unmatchedRequestsList.length > 0 && (
                  <select
                    aria-label="Choisir un élève en attente à attribuer"
                    value={chosenAssignRequest?.id || ''}
                    onChange={(e) => setDrawerAssignRequestId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-[#111827] text-xs focus:outline-none focus:border-[#0A6B74]"
                  >
                    {unmatchedRequestsList.map((ur) => (
                      <option key={ur.id} value={ur.id}>
                        {ur.student_details?.first_name} {ur.student_details?.last_name} ({ur.student_details?.anonymous_code}) — {ur.subjects_details?.map((s) => s.name).join(', ')}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!canAssignButtonActive}
                    onClick={() => {
                      if (!canAssignButtonActive) return;
                      if (chosenAssignRequest) {
                        setSelectedVolunteerDrawer(null);
                        void openMatching(chosenAssignRequest);
                      } else {
                        setSelectedVolunteerDrawer(null);
                        setActiveTab('requests');
                      }
                    }}
                    title={
                      masked
                        ? 'Attribution directe indisponible sur un profil protégé hors commune'
                        : !isAvailable
                          ? 'Ce mentor accompagne déjà un élève'
                          : chosenAssignRequest
                            ? 'Ouvrir l’attribution avec l’élève sélectionné'
                            : 'Voir les demandes en attente pour attribuer un élève'
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Attribuer un élève</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVolunteerDrawer(null);
                      setActiveTab('requests');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F5F5F7] text-[#111827] font-semibold cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#0A6B74]" />
                    <span>Dossier</span>
                  </button>

                  <Link
                    to="/contact"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F5F5F7] text-[#111827] font-semibold transition-colors"
                  >
                    <Building2 className="w-3.5 h-3.5 text-[#0A6B74]" />
                    <span>Contacter le bureau ({officeCityLabel})</span>
                  </Link>

                  {!masked && Boolean(vp.share_hours_with_institution && vp.allow_bonus_attestation) && (
                    <button
                      type="button"
                      disabled={downloadingStatementId === vp.id}
                      onClick={() => void handleDownloadInstitutionalStatement(vp)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#0A6B74] bg-[#0A6B74]/10 hover:bg-[#0A6B74]/15 text-[#0A6B74] font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {downloadingStatementId === vp.id
                          ? 'Génération...'
                          : "Attestation d'engagement"}
                      </span>
                    </button>
                  )}

                  {vp.verification_status === 'PENDING' && canValidate && (
                    <div className="w-full flex flex-wrap items-center gap-2 pt-1 border-t border-[#E5E7EB]">
                      <button
                        type="button"
                        onClick={() => void handleValidateVolunteer(vp.id, 'VERIFIED')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Valider le profil</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleValidateVolunteer(vp.id, 'REJECTED')}
                        className="px-3.5 py-1.5 rounded-full border border-[#FECACA] bg-white text-[#991B1B] hover:bg-[#FEF2F2] font-semibold cursor-pointer"
                      >
                        Refuser
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        );
      })()}

      <FamilyStudentIntakeModal
        isOpen={showIntakeModal}
        onClose={() => setShowIntakeModal(false)}
        onSuccess={() => void fetchData()}
        subjectsList={subjects}
      />
    </div>
  );
};
