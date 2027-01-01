import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { notifyError, notifySuccess } from '../../utils/errorBus';
import { downloadApiPdf } from '../../utils/downloadPdf';
import { Pairing, TutoringSession, VolunteerProfile } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { LiaisonNotebookModal } from '../../components/LiaisonNotebookModal';
import { LearningObjectivesModal } from '../../components/LearningObjectivesModal';
import { FamilyStudentIntakeModal } from '../../components/FamilyStudentIntakeModal';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import { Reveal } from '../../components/Reveal';
import { DashboardSidebarLayout } from '../../components/DashboardSidebarLayout';
import { resolveUserAvatar } from '../../utils/avatar';
import {
  Calendar,
  Clock,
  BookOpen,
  CheckCircle2,
  PlusCircle,
  FileCheck,
  ChevronRight,
  ChevronDown,
  MapPin,
  MessageSquare,
  Target,
  Award,
  Search,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  X,
  FileText,
  Check,
  Video,
  GraduationCap,
  Star,
  HeartHandshake,
  BookMarked,
  Printer,
  Download,
  BarChart3,
} from 'lucide-react';

const SESSION_ISSUE_OPTIONS = [
  { code: 'CONNECTIVITY', label: 'Connexion internet / réseau instable' },
  { code: 'POWER_OUTAGE', label: "Coupure d'électricité" },
  { code: 'AUDIO_VIDEO', label: 'Problème audio / micro / caméra' },
  { code: 'STUDENT_ABSENT_OR_LATE', label: "Retard ou absence de l'élève" },
  { code: 'MISSING_MATERIALS', label: 'Manque de manuels, cahiers ou supports' },
  { code: 'MOTIVATION_OR_BEHAVIOR', label: 'Difficulté de concentration ou motivation' },
  { code: 'SCHEDULE_CONFLICT', label: "Difficulté d'emploi du temps / créneau" },
  { code: 'SAFEGUARDING_CONCERN', label: 'Situation sensible nécessitant un suivi' },
] as const;

const SESSION_POSITIVE_OPTIONS = [
  { code: 'GOOD_PREPARATION', label: 'Élève préparé et exercices faits' },
  { code: 'PARENT_SUPPORT', label: 'Bonne implication des parents / famille' },
  { code: 'CLEAR_TOOLS', label: 'Supports et outils numériques adaptés' },
  { code: 'GOOD_PROGRESS', label: 'Progrès nets observés' },
  { code: 'SMOOTH_SCHEDULE', label: 'Créneau horaire bien adapté' },
] as const;

type TabType = 'overview' | 'students' | 'sessions' | 'toolkit' | 'certificate';

export const VolunteerDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  const [pairings, setPairings] = useState<Pairing[]>([]);
  const [sessions, setSessions] = useState<TutoringSession[]>([]);
  const [profile, setProfile] = useState<VolunteerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Disponibilité toggle
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [downloadingCertificatePdf, setDownloadingCertificatePdf] = useState(false);
  const [certificatePdfError, setCertificatePdfError] = useState<string | null>(null);

  // Modals Carnet de liaison & Objectifs (F11, F09)
  const [selectedPairingForNotes, setSelectedPairingForNotes] = useState<Pairing | null>(null);
  const [selectedPairingForObjectives, setSelectedPairingForObjectives] = useState<Pairing | null>(null);
  const [showIntakeModal, setShowIntakeModal] = useState(false);

  // Modal Saisie Compte Rendu (F08)
  const [reportingSession, setReportingSession] = useState<TutoringSession | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportForm, setReportForm] = useState({
    attendance: 'PRESENT' as 'PRESENT' | 'ABSENT_JUSTIFIED' | 'ABSENT_UNJUSTIFIED',
    duration_actual_minutes: 90,
    topics_covered: '',
    exercises_done: '',
    understanding_level: 3,
    remaining_difficulties: '',
    next_steps: '',
    encountered_issues: [] as string[],
    mentoring_positives: [] as string[],
    improvement_suggestions: '',
    liaison_note_updated: false,
    liaison_note_message: '',
  });

  // Modal Consultation Compte Rendu
  const [viewingReportSession, setViewingReportSession] = useState<TutoringSession | null>(null);

  // Modal Planifier Séance (F07)
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    pairing_id: 0,
    title: '',
    scheduled_at: '',
    duration_minutes: 90,
    mode: 'REMOTE' as 'REMOTE' | 'IN_PERSON',
    location_or_link: 'Appel WhatsApp',
  });

  // Modal Annuler / Reporter Séance
  const [cancellingSession, setCancellingSession] = useState<TutoringSession | null>(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Filtres onglet Séances & KPI repliable
  const [showSessionsKpi, setShowSessionsKpi] = useState(false);
  const [sessionSearch, setSessionSearch] = useState('');
  const [sessionStatusFilter, setSessionStatusFilter] = useState<'ALL' | 'SCHEDULED' | 'NEEDS_REPORT' | 'COMPLETED' | 'CANCELLED'>('ALL');
  const [sessionPairingFilter, setSessionPairingFilter] = useState<number | 'ALL'>('ALL');

  const fetchData = async () => {
    try {
      const [pairRes, sessRes, profRes] = await Promise.all([
        apiClient.get<Pairing[]>('/matching/pairings/'),
        apiClient.get<TutoringSession[]>('/sessions/'),
        apiClient.get<VolunteerProfile>('/volunteering/profile/me/').catch(() => null),
      ]);

      const pairList = extractResults<Pairing>(pairRes.data);
      const sessList = extractResults<TutoringSession>(sessRes.data);
      setPairings(pairList);
      setSessions(sessList);

      if (profRes && profRes.data) {
        setProfile(profRes.data);
      }

      if (pairList.length > 0 && !scheduleForm.pairing_id) {
        setScheduleForm((prev) => ({ ...prev, pairing_id: pairList[0].id }));
      }
    } catch (err) {
      console.error('Erreur lors du chargement des données bénévole', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleToggleAvailability = async () => {
    if (!profile) return;
    setUpdatingAvailability(true);
    const newStatus = !profile.is_available_for_new_student;
    try {
      const res = await apiClient.put<VolunteerProfile>('/volunteering/profile/me/', {
        is_available_for_new_student: newStatus,
      });
      setProfile(res.data);
    } catch (err) {
      notifyError(err, "Erreur lors de la mise à jour de la disponibilité.");
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const toggleReportListChoice = (
    field: 'encountered_issues' | 'mentoring_positives',
    code: string
  ) => {
    setReportForm((prev) => {
      const current = prev[field];
      const next = current.includes(code)
        ? current.filter((item) => item !== code)
        : [...current, code];
      return { ...prev, [field]: next };
    });
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingSession) return;
    setSubmittingReport(true);
    try {
      await apiClient.post('/sessions/reports/', {
        session: reportingSession.id,
        ...reportForm,
      });
      setReportingSession(null);
      setReportForm({
        attendance: 'PRESENT',
        duration_actual_minutes: 90,
        topics_covered: '',
        exercises_done: '',
        understanding_level: 3,
        remaining_difficulties: '',
        next_steps: '',
        encountered_issues: [],
        mentoring_positives: [],
        improvement_suggestions: '',
        liaison_note_updated: false,
        liaison_note_message: '',
      });
      notifySuccess('Évaluation enregistrée et transmise à la coordination.');
      fetchData();
    } catch (err) {
      notifyError(err, "Erreur lors de l'enregistrement du compte rendu.");
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSchedule(true);
    try {
      await apiClient.post('/sessions/', {
        pairing: scheduleForm.pairing_id,
        title: scheduleForm.title,
        scheduled_at: scheduleForm.scheduled_at,
        duration_minutes: scheduleForm.duration_minutes,
        mode: scheduleForm.mode,
        location_or_link: scheduleForm.location_or_link,
      });
      setShowScheduleModal(false);
      setScheduleForm({
        pairing_id: pairings[0]?.id || 0,
        title: '',
        scheduled_at: '',
        duration_minutes: 90,
        mode: 'REMOTE',
        location_or_link: 'Appel WhatsApp',
      });
      fetchData();
    } catch (err) {
      notifyError(err, "Erreur lors de la planification de la séance.");
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const handleCancelSessionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingSession) return;
    setSubmittingCancel(true);
    try {
      await apiClient.patch(`/sessions/${cancellingSession.id}/`, {
        status: 'CANCELLED',
        cancellation_reason: cancellationReason.trim() || 'Séance reportée à la demande du binôme',
      });
      setCancellingSession(null);
      setCancellationReason('');
      fetchData();
    } catch (err) {
      notifyError(err, "Erreur lors de l'annulation de la séance.");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const stats = useMemo(() => {
    const now = new Date();
    const completedSessions = sessions.filter((s) => s.status === 'COMPLETED');
    const scheduledSessions = sessions.filter(
      (s) => s.status === 'SCHEDULED' && new Date(s.scheduled_at) >= now
    );
    const pastPendingReportSessions = sessions.filter(
      (s) => s.status === 'SCHEDULED' && new Date(s.scheduled_at) < now && !s.report
    );

    const totalMinutes = completedSessions.reduce((acc, curr) => {
      const mins = curr.report?.duration_actual_minutes || curr.duration_minutes || 90;
      return acc + mins;
    }, 0);

    const hours = Math.floor(totalMinutes / 60);
    const remainingMins = totalMinutes % 60;
    const hoursFormatted = remainingMins > 0 ? `${hours}h${remainingMins}` : `${hours}h`;

    const sessionsWithReports = sessions.filter((s) => s.report);
    const presentCount = sessionsWithReports.filter((s) => s.report?.attendance === 'PRESENT').length;
    const attendanceRate =
      sessionsWithReports.length > 0
        ? Math.round((presentCount / sessionsWithReports.length) * 100)
        : 100;

    return {
      totalHoursFormatted: hoursFormatted || '0h',
      totalMinutes,
      completedCount: completedSessions.length,
      activePairingsCount: pairings.filter((p) => p.status === 'ACTIVE').length,
      totalPairingsCount: pairings.length,
      scheduledCount: scheduledSessions.length,
      pendingReportsCount: pastPendingReportSessions.length,
      pastPendingReportSessions,
      attendanceRate,
    };
  }, [sessions, pairings]);

  const nextSession = useMemo(() => {
    const now = new Date();
    const upcoming = sessions
      .filter((s) => s.status === 'SCHEDULED' && new Date(s.scheduled_at) >= now)
      .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime());
    return upcoming[0] || null;
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const now = new Date();
    return sessions.filter((s) => {
      if (sessionSearch.trim()) {
        const query = sessionSearch.toLowerCase();
        const studentName = `${s.pairing_details?.student_details?.first_name || ''} ${s.pairing_details?.student_details?.last_name || ''}`.toLowerCase();
        const title = s.title.toLowerCase();
        if (!studentName.includes(query) && !title.includes(query)) {
          return false;
        }
      }

      if (sessionPairingFilter !== 'ALL' && s.pairing !== sessionPairingFilter) {
        return false;
      }

      if (sessionStatusFilter === 'SCHEDULED') {
        return s.status === 'SCHEDULED' && new Date(s.scheduled_at) >= now;
      }
      if (sessionStatusFilter === 'NEEDS_REPORT') {
        return s.status === 'SCHEDULED' && new Date(s.scheduled_at) < now && !s.report;
      }
      if (sessionStatusFilter === 'COMPLETED') {
        return s.status === 'COMPLETED';
      }
      if (sessionStatusFilter === 'CANCELLED') {
        return s.status === 'CANCELLED' || s.status === 'MISSED';
      }

      return true;
    });
  }, [sessions, sessionSearch, sessionStatusFilter, sessionPairingFilter]);

  if (loading) {
    return (
      <div className="jm-coord-light min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-white text-[#4B5563] text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0A6B74]/25 border-t-[#0A6B74] rounded-full animate-spin" />
        <p className="font-medium">Chargement de votre portail bénévole...</p>
      </div>
    );
  }

  const inputCls =
    'w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#E5E7EB] bg-white text-[#111827] placeholder:text-[#6B7280] focus:border-[#0A6B74] focus:outline-none transition-colors';

  const renderKpiGrid = (compact = false) => (
    <div className={`grid grid-cols-2 lg:grid-cols-4 ${compact ? 'gap-2 sm:gap-2.5' : 'gap-2.5 sm:gap-3'}`}>
      <div className={`bg-white rounded-2xl border border-[#E5E7EB] ${compact ? 'p-3 sm:p-3.5' : 'p-3 sm:p-4'} space-y-1 min-w-0`}>
        <div className="flex items-center justify-between gap-1 text-[#4B5563]">
          <span className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider">Volume de tutorat</span>
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A6B74] shrink-0" />
        </div>
        <div className={`${compact ? 'text-xl sm:text-2xl' : 'text-xl sm:text-3xl'} font-bold tracking-tight text-[#0A6B74]`}>
          {stats.totalHoursFormatted}
        </div>
        <p className="text-[11px] sm:text-xs text-[#4B5563]">Heures dispensées</p>
      </div>

      <div className={`bg-white rounded-2xl border border-[#E5E7EB] ${compact ? 'p-3 sm:p-3.5' : 'p-3 sm:p-4'} space-y-1 min-w-0`}>
        <div className="flex items-center justify-between gap-1 text-[#4B5563]">
          <span className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider">Séances réalisées</span>
          <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#065F46] shrink-0" />
        </div>
        <div className={`${compact ? 'text-xl sm:text-2xl' : 'text-xl sm:text-3xl'} font-bold tracking-tight text-[#111827]`}>
          {stats.completedCount}
        </div>
        <p className="text-[11px] sm:text-xs text-[#4B5563]">Cours complétés</p>
      </div>

      <div className={`bg-white rounded-2xl border border-[#E5E7EB] ${compact ? 'p-3 sm:p-3.5' : 'p-3 sm:p-4'} space-y-1 min-w-0`}>
        <div className="flex items-center justify-between gap-1 text-[#4B5563]">
          <span className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider">Élèves en suivi</span>
          <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#111827] shrink-0" />
        </div>
        <div className={`${compact ? 'text-xl sm:text-2xl' : 'text-xl sm:text-3xl'} font-bold tracking-tight text-[#111827]`}>
          {stats.activePairingsCount}
        </div>
        <p className="text-[11px] sm:text-xs text-[#4B5563]">Binômes actifs</p>
      </div>

      <div className={`bg-white rounded-2xl border border-[#E5E7EB] ${compact ? 'p-3 sm:p-3.5' : 'p-3 sm:p-4'} space-y-1 min-w-0`}>
        <div className="flex items-center justify-between gap-1 text-[#4B5563]">
          <span className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider">Assiduité moyenne</span>
          <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#92400E] shrink-0" />
        </div>
        <div className={`${compact ? 'text-xl sm:text-2xl' : 'text-xl sm:text-3xl'} font-bold tracking-tight text-[#111827]`}>
          {stats.attendanceRate}%
        </div>
        <p className="text-[11px] sm:text-xs text-[#4B5563]">Présence en séance</p>
      </div>
    </div>
  );

  return (
    <div className="jm-coord-light min-h-screen bg-white text-[#111827] pb-16">
      {/* ── BANDEAU COMPACT EN MODE CLAIR STRICT (MAX 2 ACTIONS) ── */}
      <header className="bg-white border-b border-[#E5E7EB]">
        <div className="w-full px-3 sm:px-6 lg:px-8 py-3.5 sm:py-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Profil & Badges compacts */}
            <div className="flex items-center gap-3 min-w-0">
              <Link
                to="/profil"
                title="Modifier mon profil et ma photo"
                className="relative shrink-0 group"
              >
                <img
                  src={resolveUserAvatar(user)}
                  alt={`${user?.first_name || 'Bénévole'} ${user?.last_name || ''}`.trim()}
                  className="w-11 h-11 rounded-xl object-cover object-top border border-[#E5E7EB] group-hover:border-[#0A6B74] transition-colors bg-[#F5F5F7]"
                />
                <div
                  className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center"
                  title="Compte mentor actif"
                >
                  <Check className="w-2 h-2 text-white stroke-[3]" />
                </div>
              </Link>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h1 className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-[#111827] truncate" title={`Bonjour, ${user?.first_name || 'Bénévole'} ${user?.last_name || ''}`}>
                    Bonjour, {user?.first_name || 'Bénévole'} {user?.last_name || ''}
                  </h1>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F5F5F7] text-[#111827] border border-[#E5E7EB]">
                    Portail Mentor
                  </span>
                  {profile?.verification_status === 'VERIFIED' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                      <ShieldCheck className="w-3 h-3" />
                      Certifié
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                      <Clock className="w-3 h-3" />
                      En vérification
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      user?.safeguarding_signed
                        ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                        : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {user?.safeguarding_signed ? 'Charte signée' : 'Charte à signer'}
                  </span>
                </div>

                <div className="text-xs text-[#4B5563] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                  <span className="truncate max-w-[240px]" title={user?.email || ''}>
                    {user?.email}
                  </span>
                  {(user?.origin_city_name || user?.city) && (
                    <span
                      className="inline-flex items-center gap-1 text-[#0A6B74] font-medium truncate max-w-[220px]"
                      title={user?.origin_city_name ? `Origine : ${user.origin_city_name}` : `${user?.city} (${user?.island})`}
                    >
                      <MapPin className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {user?.origin_city_name ? `Origine : ${user.origin_city_name}` : `${user?.city} (${user?.island})`}
                      </span>
                    </span>
                  )}
                  {profile?.profession_or_studies && (
                    <span className="text-[#4B5563] truncate max-w-[220px]" title={profile.profession_or_studies}>
                      &bull; {profile.profession_or_studies}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 2 actions principales maximum */}
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleAvailability}
                disabled={updatingAvailability}
                className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  profile?.is_available_for_new_student
                    ? 'bg-[#ECFDF5] hover:bg-[#D1FAE5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#F5F5F7] hover:bg-[#E5E7EB]/60 border-[#E5E7EB] text-[#4B5563]'
                }`}
                title="Cliquer pour changer votre statut de disponibilité pour un nouvel élève"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    profile?.is_available_for_new_student ? 'bg-[#065F46]' : 'bg-[#6B7280]'
                  }`}
                />
                <span>
                  {profile?.is_available_for_new_student
                    ? 'Disponible pour nouvel élève'
                    : 'En pause temporaire'}
                </span>
              </button>

              {pairings.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>Planifier une séance</span>
                </button>
              ) : user?.can_register_families ? (
                <button
                  type="button"
                  onClick={() => setShowIntakeModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>Nouvelle inscription</span>
                </button>
              ) : (
                <Link
                  to="/missions"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors"
                >
                  <span>Voir les missions</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="w-full px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-4 sm:space-y-6">
        {/* ── MENU LATÉRAL GAUCHE SIMPLIFIÉ (1 LIGNE / ITEM, SANS TRONCATURE) ── */}
        <DashboardSidebarLayout
          variant="light-compact"
          title="Espace Mentor"
          subtitle={`${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.email}
          navAriaLabel="Menu de l'espace mentor"
          activeId={activeTab}
          onSelect={(id) => setActiveTab(id as TabType)}
          items={[
            {
              id: 'overview',
              label: "Vue d'ensemble",
              icon: <Sparkles className="w-4 h-4" />,
            },
            {
              id: 'students',
              label: 'Élèves & Binômes',
              icon: <BookOpen className="w-4 h-4" />,
              count: stats.totalPairingsCount,
            },
            {
              id: 'sessions',
              label: 'Séances & Agenda',
              icon: <Calendar className="w-4 h-4" />,
              count: sessions.length,
              badge: stats.pendingReportsCount > 0 ? `${stats.pendingReportsCount} CR` : undefined,
              badgeTone: 'gold',
            },
            {
              id: 'toolkit',
              label: 'Boîte à Outils',
              icon: <BookMarked className="w-4 h-4" />,
            },
            {
              id: 'certificate',
              label: 'Attestation',
              icon: <Award className="w-4 h-4" />,
            },
          ]}
          sidebarFooter={
            <div className="space-y-2 text-xs">
              <Link
                to="/missions"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#E5E7EB] hover:border-[#0A6B74] text-[#111827] font-semibold transition-colors"
              >
                <span>Missions ouvertes</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#0A6B74]" />
              </Link>
              <Link
                to="/configurer-profil"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#E5E7EB] hover:border-[#0A6B74] text-[#111827] font-semibold transition-colors"
              >
                <span>Mon profil mentor</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#0A6B74]" />
              </Link>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#E5E7EB] hover:border-[#0A6B74] text-[#4B5563] hover:text-[#111827] font-semibold transition-colors cursor-pointer"
              >
                <span>Actualiser les données</span>
                <RefreshCw className={`w-3.5 h-3.5 text-[#0A6B74] ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          }
        >

        {/* ── BANDEAU D'ALERTE : COMPTE RENDU EN RETARD ── */}
        {stats.pendingReportsCount > 0 && (
          <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-white border border-[#FDE68A] text-[#92400E] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h3 className="font-bold text-sm text-[#111827]">
                  {stats.pendingReportsCount} compte{stats.pendingReportsCount > 1 ? 's' : ''} rendu{stats.pendingReportsCount > 1 ? 's' : ''} post-séance à compléter
                </h3>
                <p className="text-xs text-[#92400E]">
                  Renseignez les notions travaillées et les progrès pour informer la famille et la coordination.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const pending = stats.pastPendingReportSessions[0];
                if (pending) setReportingSession(pending);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer"
            >
              <FileCheck className="w-4 h-4" />
              <span>Compléter le compte rendu</span>
            </button>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ONGLET 1 : VUE D'ENSEMBLE                                      */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* 4 KPI compacts */}
            <Reveal variant="up">{renderKpiGrid()}</Reveal>

            {nextSession ? (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0A6B74] text-white">
                      Prochaine séance
                    </span>
                    <span className="text-xs font-semibold text-[#0A6B74]">
                      {new Date(nextSession.scheduled_at).toLocaleDateString('fr-FR', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#111827] truncate" title={nextSession.title}>
                    {nextSession.title}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#4B5563]">
                    <span className="font-semibold text-[#111827]">
                      Élève : {nextSession.pairing_details?.student_details?.first_name}{' '}
                      {nextSession.pairing_details?.student_details?.last_name}
                    </span>
                    <span aria-hidden="true">&bull;</span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F5F5F7] text-[#111827] border border-[#E5E7EB] font-semibold">
                      {nextSession.pairing_details?.subject_details?.name}
                    </span>
                    <span aria-hidden="true">&bull;</span>
                    <span
                      className="inline-flex items-center gap-1 max-w-[240px] truncate"
                      title={nextSession.location_or_link || 'WhatsApp / Visio'}
                    >
                      {nextSession.mode === 'REMOTE' ? (
                        <Video className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                      )}
                      <span className="truncate">{nextSession.location_or_link || 'WhatsApp / Visio'}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {nextSession.pairing_details && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedPairingForNotes(nextSession.pairing_details!)}
                        className="px-3.5 py-2 rounded-xl bg-[#F5F5F7] hover:bg-[#E5E7EB]/60 border border-[#E5E7EB] text-[#111827] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#0A6B74]" />
                        <span>Carnet de liaison</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPairingForObjectives(nextSession.pairing_details!)}
                        className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F5F7] border border-[#E5E7EB] text-[#111827] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Target className="w-3.5 h-3.5 text-[#0A6B74]" />
                        <span>Objectifs</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('sessions')}
                    className="px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Gérer mes séances</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#F5F5F7] border border-[#E5E7EB] text-[#0A6B74] flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#111827]">Aucune séance à venir planifiée</h3>
                    <p className="text-xs text-[#4B5563]">
                      {pairings.length > 0
                        ? 'Planifiez votre prochain cours avec votre élève pour maintenir le rythme hebdomadaire.'
                        : 'Dès qu’un élève vous sera attribué par la coordination, vous pourrez planifier vos séances ici.'}
                    </p>
                  </div>
                </div>
                {pairings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                  >
                    + Planifier une séance
                  </button>
                )}
              </div>
            )}

            {/* Mes Élèves Actifs (Cartes élève) */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#111827] flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#0A6B74]" />
                  <span>Mes Élèves Accompagnés ({pairings.length})</span>
                </h2>
                {pairings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('students')}
                    className="text-xs font-semibold text-[#0A6B74] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Voir tout</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {pairings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E5E7EB] p-8 text-center space-y-3">
                  <HeartHandshake className="w-9 h-9 text-[#9CA3AF] mx-auto" />
                  <h3 className="font-bold text-[#111827] text-sm">En attente de mise en relation</h3>
                  <p className="text-xs text-[#4B5563] max-w-md mx-auto">
                    Votre profil bénévole est en cours d&apos;évaluation ou d&apos;appariement avec un élève dans vos matières.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Link
                      to="/missions"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors"
                    >
                      <span>Voir les missions ouvertes</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/configurer-profil"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E5E7EB] hover:bg-[#F5F5F7] text-[#111827] font-semibold text-xs transition-colors"
                    >
                      <span>Modifier mon profil mentor</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pairings.map((p) => {
                    const locLabel = `${p.student_details?.city || 'Ville non précisée'}${
                      p.student_details?.island_display ? `, ${p.student_details.island_display}` : ''
                    }`;
                    return (
                      <div
                        key={p.id}
                        className="bg-white rounded-2xl border border-[#E5E7EB] p-5 space-y-4 hover:border-[#D1D5DB] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] flex items-center justify-center font-bold text-base shrink-0">
                              {p.student_details?.first_name?.[0] || 'E'}
                            </div>
                            <div className="min-w-0">
                              <h3
                                className="font-display font-bold text-base text-[#111827] truncate"
                                title={`${p.student_details?.first_name || ''} ${p.student_details?.last_name || ''}`.trim()}
                              >
                                {p.student_details?.first_name} {p.student_details?.last_name}
                              </h3>
                              <p className="text-xs text-[#0A6B74] font-mono truncate" title={`${p.student_details?.anonymous_code || ''} • ${p.student_details?.grade || ''}`}>
                                {p.student_details?.anonymous_code} &bull; {p.student_details?.grade} ({p.student_details?.school_level_display || p.student_details?.school_level})
                              </p>
                            </div>
                          </div>

                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] shrink-0">
                            {p.subject_details?.name}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#4B5563] bg-[#F5F5F7] p-3 rounded-xl border border-[#E5E7EB]">
                          <div className="flex items-center gap-1.5 min-w-0" title={locLabel}>
                            <MapPin className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                            <span className="truncate">{locLabel}</span>
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0" title={`Rythme : ${p.weekly_frequency}`}>
                            <Clock className="w-3.5 h-3.5 text-[#4B5563] shrink-0" />
                            <span className="truncate">Rythme : {p.weekly_frequency}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPairingForNotes(p)}
                            className="py-2 px-3 rounded-xl bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Carnet de liaison</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedPairingForObjectives(p)}
                            className="py-2 px-3 rounded-xl bg-white hover:bg-[#F5F5F7] text-[#111827] font-semibold text-xs border border-[#E5E7EB] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Target className="w-3.5 h-3.5 text-[#0A6B74]" />
                            <span>Objectifs</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3 raccourcis bas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('certificate')}
                className="bg-white rounded-2xl p-5 border border-[#E5E7EB] hover:border-[#0A6B74] cursor-pointer transition-colors space-y-2 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-sm text-[#111827] group-hover:text-[#0A6B74] transition-colors">
                  Attestation d&apos;Engagement Bénévole
                </h4>
                <p className="text-xs text-[#4B5563]">
                  Générez et téléchargez votre justificatif officiel d&apos;heures de tutorat pour votre CV ou université.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('toolkit')}
                className="bg-white rounded-2xl p-5 border border-[#E5E7EB] hover:border-[#0A6B74] cursor-pointer transition-colors space-y-2 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] flex items-center justify-center">
                  <BookMarked className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-sm text-[#111827] group-hover:text-[#0A6B74] transition-colors">
                  Boîte à Outils &amp; Méthodologie
                </h4>
                <p className="text-xs text-[#4B5563]">
                  Accédez aux fiches méthodologiques, structure de séance et cadre de protection des mineurs.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('sessions')}
                className="bg-white rounded-2xl p-5 border border-[#E5E7EB] hover:border-[#0A6B74] cursor-pointer transition-colors space-y-2 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-sm text-[#111827] group-hover:text-[#0A6B74] transition-colors">
                  Historique des Comptes Rendus
                </h4>
                <p className="text-xs text-[#4B5563]">
                  Consultez l&apos;historique complet des notions travaillées et des bilans d&apos;assimilation des élèves.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ONGLET 2 : MES ÉLÈVES & BINÔMES DÉTAILLÉS                      */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'students' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#111827]">
                  Élèves &amp; Binômes sous ma responsabilité ({pairings.length})
                </h2>
                <p className="text-xs sm:text-sm text-[#4B5563]">
                  Accompagnement individuel, localisation complète et synthèse de la dernière séance et du prochain objectif.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {user?.can_register_families && (
                  <button
                    type="button"
                    onClick={() => setShowIntakeModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#F5F5F7] border border-[#E5E7EB] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4 text-[#0A6B74]" />
                    <span>Nouvelle inscription</span>
                  </button>
                )}
                {pairings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Programmer une séance</span>
                  </button>
                )}
              </div>
            </div>

            {pairings.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center space-y-3">
                <HeartHandshake className="w-9 h-9 text-[#9CA3AF] mx-auto" />
                <h3 className="font-bold text-[#111827] text-sm">
                  Aucun élève attribué pour le moment
                </h3>
                <p className="text-xs text-[#4B5563] max-w-md mx-auto">
                  Dès qu&apos;un élève nécessitant un soutien dans vos matières est validé par notre coordinateur, il apparaîtra ici.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {pairings.map((p) => {
                  const studentSessions = sessions
                    .filter((s) => s.pairing === p.id)
                    .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());
                  const completedSessions = studentSessions.filter((s) => s.status === 'COMPLETED');
                  const completedCount = completedSessions.length;
                  const lastSession = completedSessions[0] || studentSessions[0] || null;
                  const nextPlannedSession = studentSessions
                    .filter((s) => s.status === 'SCHEDULED' && new Date(s.scheduled_at) >= new Date())
                    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())[0] || null;
                  const fullLocality = `${p.student_details?.city || 'Ville non précisée'}${
                    p.student_details?.island_display ? `, ${p.student_details.island_display}` : ''
                  }`;
                  const objectiveSummary =
                    p.general_goals ||
                    lastSession?.report?.next_steps ||
                    (nextPlannedSession ? `Préparer : ${nextPlannedSession.title}` : 'Définir le prochain objectif pédagogique');

                  return (
                    <article
                      key={p.id}
                      className="bg-white rounded-2xl border border-[#E5E7EB] p-5 sm:p-6 hover:border-[#D1D5DB] transition-colors"
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                        {/* Colonne principale élève & localité sans troncature */}
                        <div className="lg:col-span-7 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] font-bold flex items-center justify-center text-lg shrink-0">
                                {p.student_details?.first_name?.[0] || 'E'}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-display font-bold text-base text-[#111827]">
                                    {p.student_details?.first_name} {p.student_details?.last_name}
                                  </h3>
                                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]">
                                    {p.status_display}
                                  </span>
                                </div>
                                <p className="text-xs text-[#4B5563] font-mono mt-0.5">
                                  Dossier : <span className="font-bold text-[#0A6B74]">{p.student_details?.anonymous_code}</span>
                                </p>
                              </div>
                            </div>

                            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#F5F5F7] text-[#111827] border border-[#E5E7EB]">
                              {p.subject_details?.name}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#4B5563] bg-[#F5F5F7] p-3.5 rounded-xl border border-[#E5E7EB]">
                            <div>
                              <span className="text-[10px] font-bold text-[#4B5563] block uppercase">Niveau &amp; Classe</span>
                              <span className="font-semibold text-[#111827]">
                                {p.student_details?.grade} ({p.student_details?.school_level_display || p.student_details?.school_level})
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-[#4B5563] block uppercase">Localité complète</span>
                              <span className="font-semibold text-[#111827] break-words">
                                {fullLocality}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-[#4B5563] block uppercase">Rythme &amp; Volume</span>
                              <span className="font-semibold text-[#111827]">
                                {p.weekly_frequency} &bull; {completedCount} séance{completedCount > 1 ? 's' : ''}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setSelectedPairingForNotes(p)}
                              className="px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Carnet de liaison</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedPairingForObjectives(p)}
                              className="px-4 py-2 rounded-full bg-white hover:bg-[#F5F5F7] text-[#111827] font-semibold text-xs border border-[#E5E7EB] transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <Target className="w-3.5 h-3.5 text-[#0A6B74]" />
                              <span>Objectifs d&apos;apprentissage</span>
                            </button>
                          </div>
                        </div>

                        {/* Résumé latéral compact : Dernière séance / Prochain objectif */}
                        <aside
                          aria-label="Synthèse dernière séance et prochain objectif"
                          className="lg:col-span-5 bg-[#F5F5F7] rounded-xl border border-[#E5E7EB] p-4 space-y-3"
                        >
                          <div className="space-y-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563] flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-[#0A6B74]" />
                              Dernière séance
                            </span>
                            {lastSession ? (
                              <div className="bg-white rounded-lg border border-[#E5E7EB] px-3 py-2 space-y-0.5">
                                <div className="text-xs font-semibold text-[#111827] truncate" title={lastSession.title}>
                                  {lastSession.title}
                                </div>
                                <div className="text-[11px] text-[#4B5563]">
                                  {new Date(lastSession.scheduled_at).toLocaleDateString('fr-FR', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })}{' '}
                                  &bull; {lastSession.status_display}
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-[#4B5563] bg-white rounded-lg border border-[#E5E7EB] px-3 py-2">
                                Aucune séance enregistrée pour ce binôme.
                              </p>
                            )}
                          </div>

                          <div className="space-y-1">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563] flex items-center gap-1.5">
                              <Target className="w-3.5 h-3.5 text-[#0A6B74]" />
                              Prochain objectif
                            </span>
                            <p
                              className="text-xs text-[#111827] bg-white rounded-lg border border-[#E5E7EB] px-3 py-2 leading-relaxed line-clamp-2"
                              title={objectiveSummary}
                            >
                              {objectiveSummary}
                            </p>
                          </div>
                        </aside>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ONGLET 3 : SÉANCES & AGENDA DÉTAILLÉ                           */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'sessions' && (
          <div className="space-y-4">
            {/* 4 KPI repliables / compacts au-dessus des filtres */}
            <div className="bg-[#F5F5F7] border border-[#E5E7EB] rounded-2xl p-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827]">
                    <BarChart3 className="w-3.5 h-3.5 text-[#0A6B74]" />
                    Repères :
                  </span>
                  <span>
                    <strong className="text-[#0A6B74]">{stats.totalHoursFormatted}</strong> tutorat
                  </span>
                  <span>
                    <strong className="text-[#111827]">{stats.completedCount}</strong> réalisée(s)
                  </span>
                  <span>
                    <strong className="text-[#111827]">{stats.activePairingsCount}</strong> élève(s)
                  </span>
                  <span>
                    <strong className="text-[#111827]">{stats.attendanceRate}%</strong> assiduité
                  </span>
                </div>

                <button
                  type="button"
                  aria-expanded={showSessionsKpi}
                  onClick={() => setShowSessionsKpi((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#E5E7EB] hover:border-[#0A6B74] text-[#111827] text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <span>{showSessionsKpi ? 'Masquer les cartes KPI' : 'Déplier les 4 KPI'}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showSessionsKpi ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {showSessionsKpi && renderKpiGrid(true)}
            </div>

            <div className="bg-white rounded-2xl p-4 border border-[#E5E7EB] space-y-3.5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#4B5563] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Rechercher par élève ou sujet de séance..."
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-[#E5E7EB] bg-white rounded-xl text-xs sm:text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#0A6B74] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {pairings.length > 0 && (
                    <select
                      value={sessionPairingFilter}
                      onChange={(e) => setSessionPairingFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                      className="text-xs py-2 px-3 border border-[#E5E7EB] rounded-xl bg-white text-[#111827] focus:outline-none focus:border-[#0A6B74]"
                    >
                      <option value="ALL">Tous les élèves</option>
                      {pairings.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.student_details?.first_name} {p.student_details?.last_name} ({p.subject_details?.name})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Nouvelle séance</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F5F5F7] border border-[#E5E7EB] rounded-xl w-fit max-w-full">
                {[
                  { key: 'ALL', label: 'Toutes les séances' },
                  { key: 'SCHEDULED', label: 'À venir' },
                  {
                    key: 'NEEDS_REPORT',
                    label: 'CR attendu',
                    count: stats.pendingReportsCount,
                  },
                  { key: 'COMPLETED', label: 'Terminées' },
                  { key: 'CANCELLED', label: 'Annulées' },
                ].map((st) => {
                  const active = sessionStatusFilter === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setSessionStatusFilter(st.key as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-white text-[#111827] border border-[#E5E7EB] shadow-2xs'
                          : 'text-[#4B5563] hover:text-[#111827]'
                      }`}
                    >
                      <span>{st.label}</span>
                      {st.count !== undefined && st.count > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] font-bold">
                          {st.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredSessions.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-10 text-center text-xs sm:text-sm text-[#4B5563] space-y-2">
                <Calendar className="w-8 h-8 text-[#9CA3AF] mx-auto" />
                <p>Aucune séance ne correspond aux critères de recherche sélectionnés.</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden divide-y divide-[#E5E7EB]">
                {/* En-tête de colonnes alignées sur desktop */}
                <div className="hidden md:grid md:grid-cols-12 gap-3 px-5 py-2.5 bg-[#F5F5F7] text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                  <div className="md:col-span-2">Date &amp; Heure</div>
                  <div className="md:col-span-4">Séance &amp; Matière</div>
                  <div className="md:col-span-2">Élève</div>
                  <div className="md:col-span-2">Canal / Lieu</div>
                  <div className="md:col-span-2 text-right">Action</div>
                </div>

                {filteredSessions.map((s) => {
                  const isPast = new Date(s.scheduled_at) < new Date();
                  const needsReport = isPast && s.status === 'SCHEDULED' && !s.report;
                  const studentFullName = `${s.pairing_details?.student_details?.first_name || ''} ${s.pairing_details?.student_details?.last_name || ''}`.trim();
                  const channelLabel = s.location_or_link || (s.mode === 'REMOTE' ? 'Visio WhatsApp' : 'Présentiel');

                  return (
                    <div
                      key={s.id}
                      className={`px-4 sm:px-5 py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center transition-colors ${
                        needsReport ? 'bg-[#FFFBEB]/60' : 'hover:bg-[#F5F5F7]/50'
                      }`}
                    >
                      {/* Colonne Date */}
                      <div className="md:col-span-2 flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#F5F5F7] text-[#111827] flex flex-col items-center justify-center shrink-0 border border-[#E5E7EB]">
                          <span className="text-[9px] uppercase font-bold text-[#0A6B74] leading-none">
                            {new Date(s.scheduled_at).toLocaleDateString('fr-FR', { month: 'short' })}
                          </span>
                          <span className="text-sm font-bold text-[#111827] leading-tight">
                            {new Date(s.scheduled_at).getDate()}
                          </span>
                        </div>
                        <div className="text-xs text-[#4B5563] min-w-0">
                          <div className="font-semibold text-[#111827]">
                            {new Date(s.scheduled_at).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-[11px]">{s.duration_minutes} min</div>
                        </div>
                      </div>

                      {/* Colonne Séance, Matière & Statut */}
                      <div className="md:col-span-4 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <h4 className="font-semibold text-sm text-[#111827] truncate max-w-full" title={s.title}>
                            {s.title}
                          </h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-[#F5F5F7] text-[#111827] border border-[#E5E7EB] text-[11px] font-medium">
                            {s.pairing_details?.subject_details?.name || 'Matière'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              s.status === 'COMPLETED'
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : s.status === 'CANCELLED'
                                  ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                                  : needsReport
                                    ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                                    : 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                            }`}
                          >
                            {needsReport ? 'Compte rendu requis' : s.status_display}
                          </span>
                        </div>
                        {s.cancellation_reason && (
                          <p className="text-[11px] text-[#991B1B] truncate" title={s.cancellation_reason}>
                            Motif : {s.cancellation_reason}
                          </p>
                        )}
                      </div>

                      {/* Colonne Élève */}
                      <div className="md:col-span-2 min-w-0">
                        <span className="text-xs font-semibold text-[#111827] block truncate" title={studentFullName}>
                          {studentFullName || 'Élève'}
                        </span>
                      </div>

                      {/* Colonne Canal */}
                      <div className="md:col-span-2 min-w-0">
                        <span
                          className="inline-flex items-center gap-1 text-xs text-[#4B5563] max-w-full truncate"
                          title={channelLabel}
                        >
                          {s.mode === 'REMOTE' ? (
                            <Video className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5 text-[#0A6B74] shrink-0" />
                          )}
                          <span className="truncate">{channelLabel}</span>
                        </span>
                      </div>

                      {/* Colonne Action */}
                      <div className="md:col-span-2 flex md:justify-end">
                        {s.report ? (
                          <button
                            type="button"
                            onClick={() => setViewingReportSession(s)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#F5F5F7] border border-[#E5E7EB] text-[#111827] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#0A6B74]" />
                            <span>Voir le bilan</span>
                          </button>
                        ) : needsReport ? (
                          <button
                            type="button"
                            onClick={() => setReportingSession(s)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <FileCheck className="w-3.5 h-3.5" />
                            <span>Remplir le CR</span>
                          </button>
                        ) : s.status === 'SCHEDULED' ? (
                          <button
                            type="button"
                            onClick={() => setCancellingSession(s)}
                            className="px-3 py-1.5 rounded-full text-xs font-semibold text-[#4B5563] hover:text-[#991B1B] hover:bg-[#FEF2F2] border border-[#E5E7EB] hover:border-[#FECACA] transition-colors cursor-pointer"
                          >
                            Modifier / Annuler
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ONGLET 4 : BOÎTE À OUTILS PÉDAGOGIQUE & GUIDE DU MENTOR         */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'toolkit' && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                Boîte à Outils Pédagogique du Mentor Bénévole
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Méthodes recommandées, programmes officiels et protocole de protection des mineurs.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#0E7C86]" />
                <h3 className="font-display font-bold text-base text-[#12355B]">
                  La structure type d&apos;une séance de 1h30
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    step: '1. Accueil & Écoute (10 min)',
                    desc: 'Prendre des nouvelles, vérifier le moral de l’élève et passer en revue les résultats des derniers devoirs surveillés.',
                  },
                  {
                    step: '2. Révision du cours (25 min)',
                    desc: 'Reprendre la leçon avec ses propres mots, identifier les incompréhensions et reformuler les définitions clés.',
                  },
                  {
                    step: '3. Pratique guidée (40 min)',
                    desc: 'Résolution d’exercices progressifs. Laisser l’élève chercher en autonomie avant de donner des indices méthodologiques.',
                  },
                  {
                    step: '4. Synthèse & Carnet (15 min)',
                    desc: 'Faire résumer à l’élève ce qu’il a retenu, fixer 1 ou 2 exercices d’entraînement et compléter le compte rendu de séance.',
                  },
                ].map((s, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-1.5">
                    <span className="text-xs font-extrabold text-[#0A6B74] block">{s.step}</span>
                    <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#EAF7F8] rounded-3xl p-6 border border-[#0E7C86]/25 space-y-3">
              <div className="flex items-center gap-2 text-[#12355B] font-bold text-sm">
                <ShieldCheck className="w-5 h-5 text-[#0E7C86]" />
                <span>Rappel de déontologie &amp; Protection des mineurs</span>
              </div>
              <ul className="text-xs sm:text-sm text-slate-700 space-y-2 list-disc list-inside leading-relaxed">
                <li>
                  <strong className="text-[#12355B]">Transparence avec la famille :</strong> Les parents sont systématiquement prévenus des dates de cours. Utilisez le carnet de liaison pour les bilans.
                </li>
                <li>
                  <strong className="text-[#12355B]">Pas de communications privées isolées :</strong> Tous les échanges se font dans le respect du cadre associatif et pédagogique.
                </li>
                <li>
                  <strong className="text-[#12355B]">Signalement d&apos;une difficulté :</strong> En cas de doute sur la sécurité ou la détresse d&apos;un enfant, prévenez immédiatement la coordination ou le référent protection.
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3">
              <h3 className="font-display font-bold text-base text-[#12355B]">
                Besoin d&apos;un conseil pédagogique ou d&apos;un appui ?
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                L&apos;équipe de coordination de JeMentore est à votre écoute pour vous aider à adapter les exercices, vous fournir des ressources ou faire le point sur votre binôme.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Contacter la coordination</span>
                </Link>
                <Link
                  to="/signalement-protection"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFF4F1] hover:bg-rose-100 border border-[#F26B4F]/40 text-[#D95338] text-xs font-bold transition-colors"
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>Canal protection des mineurs</span>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ONGLET 5 : ATTESTATION D'ENGAGEMENT OFFICIELLE                  */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'certificate' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                  Attestation d&apos;Engagement Citoyen &amp; Bénévolat
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Document officiel valorisant vos heures d&apos;accompagnement pour votre parcours professionnel ou académique.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={downloadingCertificatePdf}
                  onClick={async () => {
                    setDownloadingCertificatePdf(true);
                    setCertificatePdfError(null);
                    try {
                      await downloadApiPdf(
                        '/volunteering/certificate/pdf/',
                        'attestation-engagement-jementore.pdf'
                      );
                    } catch {
                      setCertificatePdfError("Impossible de télécharger l'attestation en PDF.");
                    } finally {
                      setDownloadingCertificatePdf(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#0A6B74] hover:bg-[#08565E] disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{downloadingCertificatePdf ? 'Génération...' : 'Télécharger en PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer</span>
                </button>
              </div>
            </div>

            {certificatePdfError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 print:hidden">
                {certificatePdfError}
              </div>
            )}

            <div className="bg-white rounded-3xl border-2 border-[#12355B]/15 overflow-hidden shadow-lg relative text-[#12355B]">
              <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />
              <div className="p-6 sm:p-10 space-y-8 relative">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-6 gap-4">
                  <div className="flex items-center gap-3">
                    <img src="/logo-icon.png" alt="JeMentore" className="w-12 h-12 object-contain" />
                    <div>
                      <h3 className="font-display font-bold text-base text-[#12355B] uppercase tracking-wider">
                        JeMentore • Solidarité Éducative
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Association d&apos;accompagnement scolaire &amp; mentorat solidaire
                      </p>
                    </div>
                  </div>

                  <div className="sm:text-right text-xs text-slate-500">
                    <p>Référence : ATTEST-{user?.id || 1}-{new Date().getFullYear()}</p>
                    <p>Date d&apos;émission : {new Date().toLocaleDateString('fr-FR')}</p>
                  </div>
                </div>

                <div className="space-y-4 text-center max-w-2xl mx-auto py-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#0A6B74]">
                    Certificat d&apos;engagement bénévole
                  </span>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#12355B] tracking-tight">
                    Attestation de Tutorat Scolaire Solidaire
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                    La coordination de l&apos;association <strong className="text-[#12355B]">JeMentore — Solidarité Éducative</strong> certifie par la présente que :
                  </p>
                  <div className="py-2">
                    <p className="text-xl sm:text-2xl font-extrabold text-[#0A6B74] underline decoration-[#FFB627] decoration-2 underline-offset-4">
                      {user?.first_name} {user?.last_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Bénévole engagé(e) • {user?.email}
                    </p>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    a assuré avec rigueur, bienveillance et assiduité un accompagnement scolaire individualisé totalisant :
                  </p>

                  <div className="bg-[#EAF7F8] border border-[#0E7C86]/30 rounded-2xl p-4 my-3 inline-block">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#12355B]">
                      {stats.totalHoursFormatted}
                    </span>
                    <span className="text-xs text-[#0A6B74] font-bold block mt-0.5">
                      de soutien bénévole effectif auprès d&apos;élèves accompagnés
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed max-w-lg mx-auto">
                    Compétences développées : Pédagogie différenciée, communication bienveillante, méthodologie de révision et respect du cadre de protection des mineurs.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-slate-200 pt-6 text-xs text-slate-500">
                  <div className="space-y-1">
                    <span className="font-bold text-[#12355B] block">Le Bénévole Mentor</span>
                    <p className="italic text-slate-600">{user?.first_name} {user?.last_name}</p>
                    <p className="text-[10px] text-slate-400">Signature électronique vérifiée</p>
                  </div>
                  <div className="space-y-1 sm:text-right">
                    <span className="font-bold text-[#12355B] block">La Coordination Pédagogique</span>
                    <p className="text-[#0A6B74] font-extrabold">JeMentore</p>
                    <p className="text-[10px] text-slate-400">Cachet &amp; Signature numérique officielle</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        </DashboardSidebarLayout>
      </div>

      {/* MODAL 1 : SAISIE DU COMPTE RENDU (F08) */}
      {reportingSession && (
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white border border-slate-200 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold text-[#0A6B74] uppercase tracking-wider">
                    Compte rendu post-séance
                  </span>
                  <h3 className="font-display text-base font-bold text-[#12355B]">
                    {reportingSession.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Élève : {reportingSession.pairing_details?.student_details?.first_name} {reportingSession.pairing_details?.student_details?.last_name} ({reportingSession.pairing_details?.student_details?.anonymous_code})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReportingSession(null)}
                  aria-label="Fermer la fenêtre"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#12355B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleReportSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">
                      Présence de l&apos;élève *
                    </label>
                    <select
                      value={reportForm.attendance}
                      onChange={(e) => setReportForm({ ...reportForm, attendance: e.target.value as any })}
                      className={inputCls}
                    >
                      <option value="PRESENT">Élève présent(e)</option>
                      <option value="ABSENT_JUSTIFIED">Absent(e) excusé(e)</option>
                      <option value="ABSENT_UNJUSTIFIED">Absence non justifiée</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">
                      Durée effective (minutes)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={240}
                      value={reportForm.duration_actual_minutes}
                      onChange={(e) => setReportForm({ ...reportForm, duration_actual_minutes: parseInt(e.target.value) || 90 })}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#12355B] mb-1.5">
                    Niveau d&apos;assimilation observé *
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { lvl: 1, label: '1 - Blocages persistants' },
                      { lvl: 2, label: '2 - Assimilation partielle' },
                      { lvl: 3, label: '3 - Bonne compréhension' },
                      { lvl: 4, label: '4 - Très bonne maîtrise' },
                    ].map((item) => (
                      <button
                        key={item.lvl}
                        type="button"
                        onClick={() => setReportForm({ ...reportForm, understanding_level: item.lvl })}
                        className={`p-2.5 rounded-xl border text-left font-bold text-[11px] transition-all cursor-pointer ${
                          reportForm.understanding_level === item.lvl
                            ? 'bg-[#0E7C86] text-white border-[#0E7C86] shadow-xs'
                            : 'bg-[#F7FAFC] border-slate-200 text-[#12355B] hover:border-[#0E7C86]/50'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#12355B] mb-1">
                    Notions et chapitres travaillés *
                  </label>
                  <textarea
                    required
                    rows={2}
                    placeholder="Ex : Révision du théorème de Pythagore, factorisation d'expressions, exercices types Brevet..."
                    value={reportForm.topics_covered}
                    onChange={(e) => setReportForm({ ...reportForm, topics_covered: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none resize-none"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#12355B] mb-1">
                    Exercices et méthodes abordés (optionnel)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex : Exercices 4, 5 et 8 page 112 du manuel..."
                    value={reportForm.exercises_done}
                    onChange={(e) => setReportForm({ ...reportForm, exercises_done: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#12355B] mb-1">
                    Points à revoir / Prochaine séance
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ce qu'il faudra approfondir ou continuer lors de la prochaine séance..."
                    value={reportForm.next_steps}
                    onChange={(e) => setReportForm({ ...reportForm, next_steps: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none resize-none"
                  />
                </div>

                {/* Problèmes rencontrés (remontés automatiquement aux admins) */}
                <div className="p-3.5 rounded-2xl bg-[#FFF4F1]/80 border border-[#F26B4F]/30 space-y-2">
                  <label className="block font-bold text-[#D95338]">
                    Problèmes rencontrés pendant le cours (cochez si besoin)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {SESSION_ISSUE_OPTIONS.map((opt) => {
                      const checked = reportForm.encountered_issues.includes(opt.code);
                      return (
                        <label
                          key={opt.code}
                          className={`flex items-start gap-2 p-2 rounded-xl border text-[11px] cursor-pointer transition-colors ${
                            checked
                              ? 'bg-white border-[#D95338] text-[#12355B] font-semibold'
                              : 'bg-white/70 border-slate-200 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleReportListChoice('encountered_issues', opt.code)}
                            className="mt-0.5 rounded border-slate-300 text-[#D95338]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Points positifs & amélioration du mentorat */}
                <div className="p-3.5 rounded-2xl bg-[#EAF7F8]/70 border border-[#0E7C86]/25 space-y-2.5">
                  <label className="block font-bold text-[#0A6B74]">
                    Ce qui aide au bon fonctionnement du mentorat
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {SESSION_POSITIVE_OPTIONS.map((opt) => {
                      const checked = reportForm.mentoring_positives.includes(opt.code);
                      return (
                        <label
                          key={opt.code}
                          className={`flex items-start gap-2 p-2 rounded-xl border text-[11px] cursor-pointer transition-colors ${
                            checked
                              ? 'bg-white border-[#0E7C86] text-[#12355B] font-semibold'
                              : 'bg-white/70 border-slate-200 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleReportListChoice('mentoring_positives', opt.code)}
                            className="mt-0.5 rounded border-slate-300 text-[#0E7C86]"
                          />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">
                      Suggestions pour améliorer le mentorat (l&apos;équipe admin en prendra note)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ex : Besoin de fiches PDF de 3ème, prévenir les parents d'un changement d'horaire..."
                      value={reportForm.improvement_suggestions}
                      onChange={(e) => setReportForm({ ...reportForm, improvement_suggestions: e.target.value })}
                      className="w-full p-2.5 border border-slate-200 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Carnet de liaison intégré */}
                <div className="p-3.5 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#12355B]">
                      Carnet de liaison (parents &amp; coordination)
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0A6B74] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reportForm.liaison_note_updated || Boolean(reportForm.liaison_note_message.trim())}
                        onChange={(e) => setReportForm({ ...reportForm, liaison_note_updated: e.target.checked })}
                        className="rounded border-slate-300 text-[#0E7C86]"
                      />
                      <span>Carnet déjà rempli</span>
                    </label>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Ou publiez directement un mot dans le carnet de liaison en validant ce bilan (optionnel)..."
                    value={reportForm.liaison_note_message}
                    onChange={(e) => setReportForm({ ...reportForm, liaison_note_message: e.target.value })}
                    className="w-full p-2.5 border border-slate-200 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none resize-none"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setReportingSession(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {submittingReport ? 'Enregistrement…' : 'Valider le compte rendu'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2 : CONSULTATION DU COMPTE RENDU */}
      {viewingReportSession && viewingReportSession.report && (
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white border border-slate-200 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold text-[#0A6B74] uppercase tracking-wider">
                    Bilan validé
                  </span>
                  <h3 className="font-display text-base font-bold text-[#12355B]">
                    {viewingReportSession.title}
                  </h3>
                  <p className="text-slate-500">
                    Élève : {viewingReportSession.pairing_details?.student_details?.first_name} {viewingReportSession.pairing_details?.student_details?.last_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingReportSession(null)}
                  aria-label="Fermer la fenêtre"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#12355B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#F7FAFC] p-3 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Présence</span>
                  <span className="font-bold text-[#12355B]">
                    {viewingReportSession.report.attendance_display || viewingReportSession.report.attendance}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase block">Durée</span>
                  <span className="font-bold text-[#12355B]">
                    {viewingReportSession.report.duration_actual_minutes} minutes
                  </span>
                </div>
              </div>

              <div>
                <span className="font-bold text-[#12355B] block mb-1">Niveau d&apos;assimilation :</span>
                <span className="px-3 py-1 rounded-full bg-[#EAF7F8] text-[#0A6B74] font-extrabold border border-[#0E7C86]/25 inline-block">
                  Niveau {viewingReportSession.report.understanding_level} / 4
                </span>
              </div>

              <div>
                <span className="font-bold text-[#12355B] block mb-1">Notions travaillées :</span>
                <p className="p-3 rounded-xl bg-[#F7FAFC] text-slate-700 leading-relaxed border border-slate-200">
                  {viewingReportSession.report.topics_covered}
                </p>
              </div>

              {viewingReportSession.report.exercises_done && (
                <div>
                  <span className="font-bold text-[#12355B] block mb-1">Exercices abordés :</span>
                  <p className="p-3 rounded-xl bg-[#F7FAFC] text-slate-700 leading-relaxed border border-slate-200">
                    {viewingReportSession.report.exercises_done}
                  </p>
                </div>
              )}

              {viewingReportSession.report.next_steps && (
                <div>
                  <span className="font-bold text-[#12355B] block mb-1">Prochaines étapes recommandées :</span>
                  <p className="p-3 rounded-xl bg-[#F7FAFC] text-slate-700 leading-relaxed border border-slate-200">
                    {viewingReportSession.report.next_steps}
                  </p>
                </div>
              )}

              {(viewingReportSession.report.encountered_issues_labels?.length || 0) > 0 && (
                <div className="p-3 rounded-xl bg-[#FFF4F1] border border-[#F26B4F]/30 space-y-1.5">
                  <span className="font-bold text-[#D95338] block">Problèmes signalés :</span>
                  <div className="flex flex-wrap gap-1.5">
                    {viewingReportSession.report.encountered_issues_labels?.map((lbl, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-full bg-white border border-[#F26B4F]/35 text-[#12355B] text-[11px] font-semibold">
                        {lbl}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {viewingReportSession.report.improvement_suggestions && (
                <div>
                  <span className="font-bold text-[#12355B] block mb-1">Suggestions pour le mentorat :</span>
                  <p className="p-3 rounded-xl bg-[#EAF7F8]/60 text-slate-700 leading-relaxed border border-[#0E7C86]/25">
                    {viewingReportSession.report.improvement_suggestions}
                  </p>
                </div>
              )}

              {viewingReportSession.report.admin_notes && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <span className="font-bold text-emerald-800 block">
                    Note prise par l&apos;équipe ({viewingReportSession.report.admin_follow_up_status_display}) :
                  </span>
                  <p className="text-emerald-950 leading-relaxed">
                    {viewingReportSession.report.admin_notes}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 text-right">
                <button
                  type="button"
                  onClick={() => setViewingReportSession(null)}
                  className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#12355B] font-bold transition-colors cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3 : PLANIFIER UNE SÉANCE (F07) */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white border border-slate-200 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold text-[#0A6B74] uppercase tracking-wider">
                    Planification de cours
                  </span>
                  <h3 className="font-display text-base font-bold text-[#12355B]">
                    Programmer une séance de tutorat
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  aria-label="Fermer la fenêtre"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#12355B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleScheduleSubmit} className="space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-[#12355B] mb-1">Élève concerné *</label>
                  <select
                    value={scheduleForm.pairing_id}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, pairing_id: parseInt(e.target.value) })}
                    className={inputCls}
                  >
                    {pairings.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.student_details?.first_name} {p.student_details?.last_name} — {p.subject_details?.name} ({p.student_details?.grade})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-[#12355B] mb-1">Titre / Objectif prévu *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex : Révision contrôle de mathématiques, factorisation et problèmes"
                    value={scheduleForm.title}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, title: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">Date et Heure *</label>
                    <input
                      type="datetime-local"
                      required
                      value={scheduleForm.scheduled_at}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, scheduled_at: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">Durée prévue</label>
                    <select
                      value={scheduleForm.duration_minutes}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, duration_minutes: parseInt(e.target.value) })}
                      className={inputCls}
                    >
                      <option value={60}>1 heure (60 min)</option>
                      <option value={90}>1h30 (90 min) - Recommandé</option>
                      <option value={120}>2 heures (120 min)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">Format</label>
                    <select
                      value={scheduleForm.mode}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, mode: e.target.value as any })}
                      className={inputCls}
                    >
                      <option value="REMOTE">À distance (visio / appel)</option>
                      <option value="IN_PERSON">En présentiel</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[#12355B] mb-1">Lieu ou Moyen</label>
                    <input
                      type="text"
                      placeholder="Ex : Appel WhatsApp, Google Meet, ou Bibliothèque"
                      value={scheduleForm.location_or_link}
                      onChange={(e) => setScheduleForm({ ...scheduleForm, location_or_link: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowScheduleModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submittingSchedule}
                    className="px-5 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {submittingSchedule ? 'Planification…' : 'Enregistrer la séance'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4 : ANNULER / REPORTER UNE SÉANCE */}
      {cancellingSession && (
        <div className="fixed inset-0 z-50 bg-[#111827]/30 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white border border-slate-200 rounded-3xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-display text-base font-bold text-[#12355B]">
                  Modifier ou annuler la séance
                </h3>
                <button
                  type="button"
                  onClick={() => setCancellingSession(null)}
                  aria-label="Fermer la fenêtre"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#12355B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-slate-600 leading-relaxed">
                Vous vous apprêtez à marquer la séance <strong className="text-[#12355B]">« {cancellingSession.title} »</strong> comme annulée ou reportée.
              </p>

              <form onSubmit={handleCancelSessionSubmit} className="space-y-4">
                <div>
                  <label className="block font-bold text-[#12355B] mb-1">
                    Motif d&apos;annulation ou de report *
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Ex : Coupure d'électricité, empêchement de l'élève, séance décalée à samedi..."
                    value={cancellationReason}
                    onChange={(e) => setCancellationReason(e.target.value)}
                    className="w-full p-3 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none resize-none"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setCancellingSession(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Fermer
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCancel}
                    className="px-4 py-2 rounded-xl bg-[#D95338] hover:bg-rose-700 text-white font-bold transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {submittingCancel ? 'Mise à jour…' : 'Confirmer l’annulation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5 : CARNET DE LIAISON (F11) */}
      {selectedPairingForNotes && (
        <LiaisonNotebookModal
          isOpen={true}
          onClose={() => setSelectedPairingForNotes(null)}
          pairing={selectedPairingForNotes}
        />
      )}

      {/* MODAL 6 : OBJECTIFS PÉDAGOGIQUES (F09) */}
      {selectedPairingForObjectives && (
        <LearningObjectivesModal
          isOpen={true}
          onClose={() => setSelectedPairingForObjectives(null)}
          studentId={selectedPairingForObjectives.student}
          studentName={`${selectedPairingForObjectives.student_details?.first_name} ${selectedPairingForObjectives.student_details?.last_name}`}
          studentCode={selectedPairingForObjectives.student_details?.anonymous_code || ''}
          canEdit={true}
          defaultSubjectId={selectedPairingForObjectives.subject}
          defaultSubjectName={selectedPairingForObjectives.subject_details?.name}
        />
      )}

      {user?.can_register_families && (
        <FamilyStudentIntakeModal
          isOpen={showIntakeModal}
          onClose={() => setShowIntakeModal(false)}
          onSuccess={() => void fetchData()}
        />
      )}
    </div>
  );
};
