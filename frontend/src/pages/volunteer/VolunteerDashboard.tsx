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

  // Filtres onglet Séances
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
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <p className="font-medium">Chargement de votre portail bénévole...</p>
      </div>
    );
  }

  const inputCls =
    'w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none transition-colors';

  return (
    <div className="min-h-screen bg-[#F7FAFC] text-[#12355B] pb-16">
      {/* ── BANDEAU HERO DU PORTAIL BÉNÉVOLE ── */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-25" aria-hidden="true" />
        <div className="w-full px-3 sm:px-6 lg:px-8 py-6 sm:py-10 relative z-10">
          <div className="jm-hero-enter flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
            {/* Profil & Badges */}
            <div className="flex items-start gap-3 sm:gap-5">
              <Link
                to="/profil"
                title="Modifier mon profil et ma photo"
                className="relative shrink-0 group"
              >
                <img
                  src={resolveUserAvatar(user)}
                  alt={`${user?.first_name || 'Bénévole'} ${user?.last_name || ''}`.trim()}
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl object-cover object-top shadow-md border-2 border-white/30 group-hover:border-[#FFB627] transition-colors bg-white"
                />
                <div
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-400 border-2 border-[#12355B] flex items-center justify-center"
                  title="Compte mentor actif"
                >
                  <Check className="w-3 h-3 text-[#12355B] stroke-[3]" />
                </div>
              </Link>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-white/10 text-[#FFB627] border border-white/15">
                    Portail Mentor &amp; Tuteur Bénévole
                  </span>
                  {profile?.verification_status === 'VERIFIED' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                      <ShieldCheck className="w-3 h-3 text-emerald-300" />
                      Profil Certifié &amp; Validé
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-200 border border-amber-400/30">
                      <Clock className="w-3 h-3 text-amber-300" />
                      Vérification en cours
                    </span>
                  )}
                  {user?.safeguarding_signed ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0E7C86]/35 text-cyan-100 border border-cyan-300/30">
                      <ShieldCheck className="w-3 h-3" />
                      Charte éthique signée
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/20 text-rose-100 border border-rose-300/30">
                      <ShieldCheck className="w-3 h-3" />
                      Charte éthique à signer
                    </span>
                  )}
                </div>

                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                  Bonjour, {user?.first_name || 'Bénévole'} {user?.last_name || ''}
                </h1>

                <p className="text-xs sm:text-sm text-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="break-all">{user?.email}</span>
                  {(user?.origin_city_name || user?.city) && (
                    <span className="inline-flex items-center gap-1 text-[#FFB627]">
                      <MapPin className="w-3 h-3" />
                      {user?.origin_city_name ? `Origine : ${user.origin_city_name}` : `${user?.city} (${user?.island})`}
                    </span>
                  )}
                  {profile?.profession_or_studies && (
                    <span className="text-slate-300">• {profile.profession_or_studies}</span>
                  )}
                </p>
              </div>
            </div>

            {/* Actions rapides du header */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleAvailability}
                disabled={updatingAvailability}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  profile?.is_available_for_new_student
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-300/40 text-emerald-100'
                    : 'bg-white/10 hover:bg-white/15 border-white/20 text-slate-200'
                }`}
                title="Cliquer pour changer votre statut de disponibilité pour un nouvel élève"
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    profile?.is_available_for_new_student ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                <span>
                  {profile?.is_available_for_new_student
                    ? 'Disponible pour nouvel élève'
                    : 'En pause temporaire'}
                </span>
              </button>

              {pairings.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(true)}
                  className="jm-btn-shine inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Planifier une séance</span>
                </button>
              )}

              {user?.can_register_families && (
                <button
                  type="button"
                  onClick={() => setShowIntakeModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Nouvelle inscription / Famille &amp; Élève</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRefresh}
                className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 hover:text-white transition-colors cursor-pointer"
                title="Actualiser les données"
                aria-label="Actualiser les données"
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      <div className="w-full px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5 sm:space-y-6">
        {/* ── MENU LATÉRAL GAUCHE + CONTENU ── */}
        <DashboardSidebarLayout
          title="Espace Mentor"
          subtitle={`${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.email}
          navAriaLabel="Menu de l'espace mentor"
          activeId={activeTab}
          onSelect={(id) => setActiveTab(id as TabType)}
          items={[
            {
              id: 'overview',
              label: "Vue d'ensemble",
              description: 'Résumé & actions rapides',
              icon: <Sparkles className="w-4 h-4" />,
            },
            {
              id: 'students',
              label: 'Mes Élèves & Binômes',
              description: 'Carnets & objectifs',
              icon: <BookOpen className="w-4 h-4" />,
              count: stats.totalPairingsCount,
            },
            {
              id: 'sessions',
              label: 'Séances & Agenda',
              description: 'Planning & comptes rendus',
              icon: <Calendar className="w-4 h-4" />,
              badge: stats.pendingReportsCount > 0 ? `${stats.pendingReportsCount} à rédiger` : undefined,
              badgeTone: 'gold',
            },
            {
              id: 'toolkit',
              label: 'Boîte à Outils',
              description: 'Guides & fiches méthode',
              icon: <BookMarked className="w-4 h-4" />,
            },
            {
              id: 'certificate',
              label: 'Attestation',
              description: 'Justificatif officiel PDF',
              icon: <Award className="w-4 h-4" />,
            },
          ]}
          sidebarFooter={
            <div className="space-y-2 text-xs">
              <Link
                to="/missions"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0E7C86] text-[#12355B] font-semibold transition-colors"
              >
                <span>Missions ouvertes</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#0E7C86]" />
              </Link>
              <Link
                to="/configurer-profil"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0E7C86] text-[#12355B] font-semibold transition-colors"
              >
                <span>Mon profil mentor</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#0E7C86]" />
              </Link>
            </div>
          }
        >

        {/* ── BANDEAU D'ALERTE : COMPTE RENDU EN RETARD ── */}
        {stats.pendingReportsCount > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-0.5">
                <h3 className="font-bold text-sm text-[#12355B]">
                  {stats.pendingReportsCount} compte{stats.pendingReportsCount > 1 ? 's' : ''} rendu{stats.pendingReportsCount > 1 ? 's' : ''} post-séance à compléter
                </h3>
                <p className="text-xs text-amber-900">
                  Renseignez les notions travaillées et les progrès pour tenir informés la famille et le coordinateur pédagogique.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const pending = stats.pastPendingReportSessions[0];
                if (pending) setReportingSession(pending);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs shadow-sm transition-colors shrink-0 cursor-pointer"
            >
              <FileCheck className="w-4 h-4" />
              <span>Compléter le compte rendu</span>
            </button>
          </div>
        )}

        {/* ── CARTES KPI STATISTIQUES ── */}
        <Reveal variant="up">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Volume de tutorat</span>
                <Clock className="w-4 h-4 text-[#0E7C86] shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#0E7C86]">
                {stats.totalHoursFormatted}
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Heures dispensées</p>
            </div>

            <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Séances réalisées</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#12355B]">
                {stats.completedCount}
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Cours complétés</p>
            </div>

            <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Élèves en suivi</span>
                <GraduationCap className="w-4 h-4 text-[#12355B] shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#12355B]">
                {stats.activePairingsCount}
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Binômes actifs</p>
            </div>

            <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Assiduité moyenne</span>
                <Award className="w-4 h-4 text-[#FFB627] shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#12355B]">
                {stats.attendanceRate}%
              </div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Présence en séance</p>
            </div>
          </div>
        </Reveal>

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* ONGLET 1 : VUE D'ENSEMBLE                                      */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {nextSession ? (
              <div className="bg-white rounded-3xl border border-[#0E7C86]/35 overflow-hidden shadow-sm">
                <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
                <div className="p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#0E7C86] text-white">
                        Prochaine séance
                      </span>
                      <span className="text-xs font-bold text-[#0A6B74]">
                        {new Date(nextSession.scheduled_at).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                      {nextSession.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-bold text-[#12355B]">
                        Élève : {nextSession.pairing_details?.student_details?.first_name}{' '}
                        {nextSession.pairing_details?.student_details?.last_name}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#EAF7F8] text-[#0A6B74] border border-[#0E7C86]/25 font-semibold">
                        {nextSession.pairing_details?.subject_details?.name}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="flex items-center gap-1">
                        {nextSession.mode === 'REMOTE' ? (
                          <Video className="w-3.5 h-3.5 text-[#0E7C86]" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 text-[#0E7C86]" />
                        )}
                        {nextSession.location_or_link || 'WhatsApp / Visio'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {nextSession.pairing_details && (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForNotes(nextSession.pairing_details!)}
                          className="px-3.5 py-2 rounded-xl bg-[#EAF7F8] hover:bg-[#d8f1f3] border border-[#0E7C86]/25 text-[#0A6B74] text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Carnet de liaison</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForObjectives(nextSession.pairing_details!)}
                          className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#12355B] text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <Target className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>Objectifs</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setActiveTab('sessions')}
                      className="px-4 py-2 rounded-xl bg-[#12355B] hover:bg-[#1B497A] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Gérer mes séances</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#EAF7F8] border border-[#0E7C86]/25 text-[#0E7C86] flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm text-[#12355B]">Aucune séance à venir planifiée</h3>
                    <p className="text-xs text-slate-600">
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
                    className="px-4 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
                  >
                    + Planifier une séance
                  </button>
                )}
              </div>
            )}

            {/* Mes Élèves Actifs (Aperçu rapide) */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#12355B] flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#0E7C86]" />
                  <span>Mes Élèves Accompagnés ({pairings.length})</span>
                </h2>
                {pairings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('students')}
                    className="text-xs font-bold text-[#0A6B74] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Voir tout</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {pairings.length === 0 ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4 shadow-2xs">
                  <HeartHandshake className="w-10 h-10 text-slate-300 mx-auto" />
                  <h3 className="font-bold text-[#12355B] text-sm">En attente de mise en relation</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Votre profil bénévole est en cours d&apos;évaluation ou d&apos;appariement avec un élève dans vos matières.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <Link
                      to="/missions"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs shadow-xs transition-colors"
                    >
                      <span>Voir les missions ouvertes</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/configurer-profil"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 hover:bg-slate-50 text-[#12355B] font-bold text-xs transition-colors"
                    >
                      <span>Modifier mon profil mentor</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pairings.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs hover:shadow-md transition-shadow space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-2xl bg-[#12355B] text-[#FFB627] flex items-center justify-center font-extrabold text-base shrink-0">
                            {p.student_details?.first_name?.[0] || 'E'}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display font-bold text-base text-[#12355B] leading-snug">
                              {p.student_details?.first_name} {p.student_details?.last_name}
                            </h3>
                            <p className="text-xs text-[#0A6B74] font-mono">
                              {p.student_details?.anonymous_code} • {p.student_details?.grade} ({p.student_details?.school_level_display || p.student_details?.school_level})
                            </p>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EAF7F8] text-[#0A6B74] border border-[#0E7C86]/25 shrink-0">
                          {p.subject_details?.name}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 bg-[#F7FAFC] p-3 rounded-2xl border border-slate-200/80">
                        <div className="flex items-center gap-1.5 truncate">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{p.student_details?.city}, {p.student_details?.island_display}</span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">Rythme : {p.weekly_frequency}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForNotes(p)}
                          className="py-2 px-3 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Carnet de liaison</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForObjectives(p)}
                          className="py-2 px-3 rounded-xl bg-white hover:bg-slate-50 text-[#12355B] font-bold text-xs border border-slate-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Target className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>Objectifs</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Raccourcis professionnels */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('certificate')}
                className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-[#0E7C86] shadow-2xs hover:shadow-md cursor-pointer transition-all space-y-2 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-[#EAF7F8] border border-[#0E7C86]/20 text-[#0E7C86] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-sm text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                  Attestation d&apos;Engagement Bénévole
                </h4>
                <p className="text-xs text-slate-600">
                  Générez et téléchargez votre justificatif officiel d&apos;heures de tutorat pour votre CV ou université.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('toolkit')}
                className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-[#0E7C86] shadow-2xs hover:shadow-md cursor-pointer transition-all space-y-2 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-[#C97A00] flex items-center justify-center">
                  <BookMarked className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-sm text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                  Boîte à Outils &amp; Méthodologie
                </h4>
                <p className="text-xs text-slate-600">
                  Accédez aux fiches méthodologiques, structure de séance et cadre de protection des mineurs.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('sessions')}
                className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-[#0E7C86] shadow-2xs hover:shadow-md cursor-pointer transition-all space-y-2 text-left group"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-[#12355B] flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-sm text-[#12355B] group-hover:text-[#0A6B74] transition-colors">
                  Historique des Comptes Rendus
                </h4>
                <p className="text-xs text-slate-600">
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
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                  Élèves &amp; Binômes sous ma responsabilité ({pairings.length})
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  Accompagnement pédagogique individuel, suivi du carnet de liaison et atteinte des objectifs.
                </p>
              </div>

              {pairings.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Programmer une séance</span>
                </button>
              )}
            </div>

            {pairings.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3 shadow-2xs">
                <HeartHandshake className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="font-bold text-[#12355B] text-sm">
                  Aucun élève attribué pour le moment
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Dès qu&apos;un élève nécessitant un soutien dans vos matières est validé par notre coordinateur, il apparaîtra ici.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {pairings.map((p) => {
                  const studentSessions = sessions.filter((s) => s.pairing === p.id);
                  const completedCount = studentSessions.filter((s) => s.status === 'COMPLETED').length;

                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-3xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-12 h-12 rounded-2xl bg-[#12355B] text-[#FFB627] font-extrabold flex items-center justify-center text-lg shrink-0">
                            {p.student_details?.first_name?.[0] || 'E'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display font-bold text-base text-[#12355B]">
                                {p.student_details?.first_name} {p.student_details?.last_name}
                              </h3>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {p.status_display}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 font-mono mt-0.5">
                              Identifiant dossier : <span className="font-bold text-[#0A6B74]">{p.student_details?.anonymous_code}</span>
                            </p>
                          </div>
                        </div>

                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#EAF7F8] text-[#0A6B74] border border-[#0E7C86]/25">
                          {p.subject_details?.name}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-700 bg-[#F7FAFC] p-3.5 rounded-2xl border border-slate-200/80">
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 block uppercase">Niveau &amp; Classe</span>
                          <span className="font-bold text-[#12355B]">{p.student_details?.grade} ({p.student_details?.school_level_display || p.student_details?.school_level})</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 block uppercase">Localité</span>
                          <span className="font-bold text-[#12355B] truncate block">
                            {p.student_details?.city}, {p.student_details?.island_display}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 block uppercase">Rythme fixé</span>
                          <span className="font-bold text-[#12355B]">{p.weekly_frequency}</span>
                        </div>
                      </div>

                      {p.general_goals && (
                        <div className="text-xs space-y-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                            Objectif global prioritaire :
                          </span>
                          <p className="text-[#12355B] bg-[#EAF7F8] p-3 rounded-xl border border-[#0E7C86]/20 italic text-xs leading-relaxed">
                            « {p.general_goals} »
                          </p>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                        <span>Séances réalisées pour ce binôme :</span>
                        <span className="font-extrabold text-[#12355B]">{completedCount} séance{completedCount > 1 ? 's' : ''}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForNotes(p)}
                          className="py-2.5 px-3 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Carnet de liaison</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedPairingForObjectives(p)}
                          className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 text-[#12355B] font-bold text-xs border border-slate-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Target className="w-3.5 h-3.5 text-[#0E7C86]" />
                          <span>Objectifs</span>
                        </button>
                      </div>
                    </div>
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
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Rechercher par élève ou sujet de séance..."
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-300 bg-white rounded-xl text-xs sm:text-sm text-[#12355B] placeholder:text-slate-400 focus:border-[#0E7C86] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {pairings.length > 0 && (
                    <select
                      value={sessionPairingFilter}
                      onChange={(e) => setSessionPairingFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
                      className="text-xs py-2 px-3 border border-slate-300 rounded-xl bg-white text-[#12355B] focus:outline-none focus:border-[#0E7C86]"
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
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow-xs transition-colors shrink-0 cursor-pointer"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Nouvelle séance</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {[
                  { key: 'ALL', label: 'Toutes les séances' },
                  { key: 'SCHEDULED', label: 'À venir / Planifiées' },
                  {
                    key: 'NEEDS_REPORT',
                    label: 'En attente de compte rendu',
                    count: stats.pendingReportsCount,
                  },
                  { key: 'COMPLETED', label: 'Terminées & Validées' },
                  { key: 'CANCELLED', label: 'Annulées / Absences' },
                ].map((st) => {
                  const active = sessionStatusFilter === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setSessionStatusFilter(st.key as any)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-[#12355B] text-white shadow-xs'
                          : 'bg-[#F7FAFC] text-slate-600 hover:text-[#12355B] hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      <span>{st.label}</span>
                      {st.count !== undefined && st.count > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#FFB627] text-[#12355B] font-extrabold">
                          {st.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredSessions.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center text-xs sm:text-sm text-slate-500 space-y-2 shadow-2xs">
                <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
                <p>Aucune séance ne correspond aux critères de recherche sélectionnés.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredSessions.map((s) => {
                  const isPast = new Date(s.scheduled_at) < new Date();
                  const needsReport = isPast && s.status === 'SCHEDULED' && !s.report;

                  return (
                    <div
                      key={s.id}
                      className={`rounded-2xl p-4 sm:p-5 border transition-all shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                        needsReport
                          ? 'border-amber-300 bg-amber-50/70'
                          : 'bg-white border-slate-200 hover:border-[#0E7C86]/40'
                      }`}
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-[#F7FAFC] text-[#12355B] flex flex-col items-center justify-center shrink-0 border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-[#0A6B74] leading-none">
                            {new Date(s.scheduled_at).toLocaleDateString('fr-FR', { month: 'short' })}
                          </span>
                          <span className="text-base font-extrabold text-[#12355B] leading-tight">
                            {new Date(s.scheduled_at).getDate()}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-bold text-sm text-[#12355B]">{s.title}</h4>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                s.status === 'COMPLETED'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : s.status === 'CANCELLED'
                                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                                    : needsReport
                                      ? 'bg-amber-100 text-amber-900 border-amber-300 font-extrabold'
                                      : 'bg-[#EAF7F8] text-[#0A6B74] border-[#0E7C86]/25'
                              }`}
                            >
                              {needsReport ? 'Compte rendu requis' : s.status_display}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                            <span className="font-semibold text-[#12355B]">
                              {s.pairing_details?.student_details?.first_name} {s.pairing_details?.student_details?.last_name}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span>{s.pairing_details?.subject_details?.name}</span>
                            <span className="text-slate-300">•</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {new Date(s.scheduled_at).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}{' '}
                              ({s.duration_minutes} min)
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-slate-700">{s.location_or_link || 'Visio WhatsApp'}</span>
                          </div>

                          {s.cancellation_reason && (
                            <p className="text-[11px] text-[#D95338] italic">
                              Motif : {s.cancellation_reason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:self-end md:self-center shrink-0">
                        {s.report ? (
                          <button
                            type="button"
                            onClick={() => setViewingReportSession(s)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F7FAFC] hover:bg-slate-100 border border-slate-300 text-[#12355B] text-xs font-bold transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#0E7C86]" />
                            <span>Voir le bilan</span>
                          </button>
                        ) : needsReport ? (
                          <button
                            type="button"
                            onClick={() => setReportingSession(s)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-xs transition-colors cursor-pointer"
                          >
                            <FileCheck className="w-3.5 h-3.5" />
                            <span>Remplir le CR</span>
                          </button>
                        ) : s.status === 'SCHEDULED' ? (
                          <button
                            type="button"
                            onClick={() => setCancellingSession(s)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-[#D95338] hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#12355B] hover:bg-[#1B497A] disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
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
        <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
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
        <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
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
        <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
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
