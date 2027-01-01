import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, extractResults } from '../../api/client';
import { notifyError } from '../../utils/errorBus';
import { Student, Pairing, TutoringSession } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { LiaisonNotebookModal } from '../../components/LiaisonNotebookModal';
import { LearningObjectivesModal } from '../../components/LearningObjectivesModal';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import { Reveal } from '../../components/Reveal';
import {
  Users,
  Calendar,
  BookOpen,
  CheckCircle2,
  Clock,
  PlusCircle,
  MessageSquare,
  Target,
  UserX,
  XCircle,
  GraduationCap,
  MapPin,
  FileText,
} from 'lucide-react';

export const FamilyDashboard: React.FC = () => {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [pairings, setPairings] = useState<Pairing[]>([]);
  const [sessions, setSessions] = useState<TutoringSession[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals Carnet de liaison & Objectifs (F11, F09)
  const [selectedPairingForNotes, setSelectedPairingForNotes] = useState<Pairing | null>(null);
  const [selectedPairingForObjectives, setSelectedPairingForObjectives] = useState<Pairing | null>(null);

  // Modal Demande de changement de tuteur
  const [changePairing, setChangePairing] = useState<Pairing | null>(null);
  const [changeReason, setChangeReason] = useState('');
  const [submittingChange, setSubmittingChange] = useState(false);
  const [changeSuccess, setChangeSuccess] = useState(false);

  const fetchFamilyData = () => {
    Promise.all([
      apiClient.get<Student[]>('/pedagogy/students/'),
      apiClient.get<Pairing[]>('/matching/pairings/'),
      apiClient.get<TutoringSession[]>('/sessions/'),
    ])
      .then(([stuRes, pairRes, sessRes]) => {
        setStudents(extractResults<Student>(stuRes.data));
        setPairings(extractResults<Pairing>(pairRes.data));
        setSessions(extractResults<TutoringSession>(sessRes.data));
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchFamilyData();
  }, []);

  const handleRequestChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changePairing || !changeReason.trim()) return;
    setSubmittingChange(true);
    try {
      await apiClient.post(`/matching/pairings/${changePairing.id}/request-change/`, {
        reason: changeReason.trim(),
      });
      setChangeSuccess(true);
      setTimeout(() => {
        setChangePairing(null);
        setChangeSuccess(false);
        setChangeReason('');
        fetchFamilyData();
      }, 1500);
    } catch (err) {
      notifyError(err, "Erreur lors de la transmission de la demande de changement.");
    } finally {
      setSubmittingChange(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <span>Chargement de votre espace famille...</span>
      </div>
    );
  }

  const activePairingsCount = pairings.filter((p) => p.status === 'ACTIVE').length;
  const completedSessionsCount = sessions.filter((s) => s.status === 'COMPLETED').length;
  const reportsCount = sessions.filter((s) => Boolean(s.report)).length;

  return (
    <div className="jm-apple-canvas min-h-screen pb-16">
      {/* En-tête JeMentore */}
      <section className="relative bg-[#12355B] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none jm-dot-grid opacity-25" aria-hidden="true" />
        <div className="w-full px-3 sm:px-6 lg:px-8 py-5 sm:py-9 relative z-10">
          <div className="jm-hero-enter flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-[#FFB627]">
                Espace Famille &amp; Parents
              </span>
              <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-white">
                Bienvenue, {user?.first_name} {user?.last_name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
                Suivez l&apos;accompagnement scolaire de vos enfants, vos échanges avec les tuteurs et les bilans de séances.
              </p>
            </div>

            <Link
              to="/demande-soutien"
              className="jm-btn-shine w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-xs sm:text-sm shadow-md transition-all shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Inscrire un autre enfant</span>
            </Link>
          </div>
        </div>
        <div className="h-[3px] w-full jm-logo-bar" aria-hidden="true" />
      </section>

      <div className="w-full px-3 sm:px-6 lg:px-8 pt-4 sm:pt-8 space-y-5 sm:space-y-8">
        <TerritorialBanner user={user} variant="compact-light" />
        {/* Barre KPI */}
        <Reveal variant="up">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1">
              <div className="flex items-center justify-between jm-apple-muted">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Enfants inscrits</span>
                <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-text)' }} />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold" style={{ color: 'var(--jm-text)' }}>{students.length}</div>
              <p className="text-[10.5px] sm:text-[11px] jm-apple-muted">Dossiers suivis</p>
            </div>

            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1">
              <div className="flex items-center justify-between jm-apple-muted">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Binômes actifs</span>
                <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold" style={{ color: 'var(--jm-accent)' }}>{activePairingsCount}</div>
              <p className="text-[10.5px] sm:text-[11px] jm-apple-muted">Tuteurs attribués</p>
            </div>

            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1">
              <div className="flex items-center justify-between jm-apple-muted">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Séances réalisées</span>
                <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold" style={{ color: 'var(--jm-text)' }}>{completedSessionsCount}</div>
              <p className="text-[10.5px] sm:text-[11px] jm-apple-muted">{sessions.length} séance(s) au total</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 shadow-2xs space-y-1">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">Bilans reçus</span>
                <FileText className="w-4 h-4 text-[#FFB627] shrink-0" />
              </div>
              <div className="text-xl sm:text-3xl font-extrabold text-[#12355B]">{reportsCount}</div>
              <p className="text-[10.5px] sm:text-[11px] text-slate-500">Comptes rendus</p>
            </div>
          </div>
        </Reveal>

        {/* 1. Mes Enfants Inscrits */}
        <Reveal variant="up">
          <div className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#0E7C86]" />
              <span>Mes Enfants ({students.length})</span>
            </h2>

            {students.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 text-center space-y-3 shadow-2xs">
                <GraduationCap className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-[#12355B]">
                  Aucun élève inscrit sur ce compte pour le moment.
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Déposez une demande gratuite pour permettre à la coordination de vous attribuer un mentor bénévole.
                </p>
                <Link
                  to="/demande-soutien"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold transition-colors"
                >
                  <PlusCircle className="w-4 h-4" />
                  Faire une première demande de soutien
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {students.map((student) => {
                  const studentPairings = pairings.filter((p) => p.student === student.id);
                  const studentPairing =
                    studentPairings.find((p) => p.status === 'ACTIVE' || p.status === 'REASSIGNMENT_REQUESTED') ||
                    studentPairings[0];

                  return (
                    <div
                      key={student.id}
                      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-2xs hover:shadow-md transition-shadow space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className="font-display font-bold text-lg text-[#12355B]">
                            {student.first_name} {student.last_name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#0A6B74]">
                              <GraduationCap className="w-3.5 h-3.5" />
                              {student.grade} • {student.school_level_display}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {student.city}, {student.island_display}
                            </span>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-[#F7FAFC] border border-slate-200 text-[#12355B]">
                          {student.anonymous_code}
                        </span>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200/80 space-y-3">
                        <span className="text-[11px] font-bold text-slate-500 block uppercase tracking-wider">
                          Accompagnement bénévole
                        </span>

                        {studentPairing ? (
                          <div className="space-y-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[#12355B] text-sm">
                                Tuteur : {studentPairing.volunteer_details?.first_name}{' '}
                                {studentPairing.volunteer_details?.last_name}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  studentPairing.status === 'REASSIGNMENT_REQUESTED'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : studentPairing.status === 'ACTIVE'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {studentPairing.status === 'REASSIGNMENT_REQUESTED'
                                  ? 'Changement demandé'
                                  : studentPairing.status_display}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600">
                              <span>
                                Matière : <strong className="text-[#12355B]">{studentPairing.subject_details?.name}</strong>
                              </span>
                              <span>
                                Rythme : <strong className="text-[#12355B]">{studentPairing.weekly_frequency}</strong>
                              </span>
                            </div>

                            {studentPairing.status === 'REASSIGNMENT_REQUESTED' && (
                              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-900 text-xs border border-amber-200">
                                Votre demande de réattribution est en cours d&apos;examen par la coordination pédagogique.
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-200">
                              <button
                                type="button"
                                onClick={() => setSelectedPairingForNotes(studentPairing)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold transition-colors cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Carnet de liaison</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedPairingForObjectives(studentPairing)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-[#12355B] text-xs font-bold border border-slate-300 transition-colors cursor-pointer"
                              >
                                <Target className="w-3.5 h-3.5 text-[#0E7C86]" />
                                <span>Objectifs</span>
                              </button>
                            </div>

                            {studentPairing.status === 'ACTIVE' && (
                              <div className="pt-1 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setChangePairing(studentPairing);
                                    setChangeReason('');
                                    setChangeSuccess(false);
                                  }}
                                  className="text-[11px] text-slate-500 hover:text-[#D95338] underline font-medium cursor-pointer"
                                >
                                  Demander un changement de bénévole
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Demande en cours de traitement par la coordination pour attribution d&apos;un tuteur.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Reveal>

        {/* 2. Suivi des Séances & Comptes Rendus Reçus */}
        <Reveal variant="up">
          <div className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#12355B] flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#0E7C86]" />
              <span>Séances &amp; Bilans Pédagogiques Reçus ({sessions.length})</span>
            </h2>

            {sessions.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-xs sm:text-sm text-slate-500 shadow-2xs">
                Aucun historique de séance disponible pour le moment.
              </div>
            ) : (
              <div className="space-y-4">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="jm-apple-card p-5 sm:p-6 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3" style={{ borderBottom: '1px solid var(--jm-border)' }}>
                      <div className="space-y-0.5">
                        <h3 className="font-display font-bold text-base text-[#12355B]">{s.title}</h3>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          {s.pairing_details?.student_details && (
                            <span className="font-semibold text-[#0A6B74]">
                              Élève : {s.pairing_details.student_details.first_name}{' '}
                              {s.pairing_details.student_details.last_name}
                            </span>
                          )}
                          <span>
                            Prévue le{' '}
                            {new Date(s.scheduled_at).toLocaleDateString('fr-FR', {
                              day: 'numeric',
                              month: 'long',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold self-start sm:self-auto border ${
                          s.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : s.status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {s.status_display}
                      </span>
                    </div>

                    {s.report ? (
                      <div className="space-y-3 text-xs sm:text-sm text-slate-700 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <div className="p-2.5 rounded-xl bg-[#F7FAFC] border border-slate-200/80">
                            <strong className="text-[#12355B]">Présence :</strong>{' '}
                            <span className="text-emerald-700 font-semibold">{s.report.attendance_display}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-[#F7FAFC] border border-slate-200/80">
                            <strong className="text-[#12355B]">Compréhension :</strong>{' '}
                            <span className="text-[#0A6B74] font-semibold">
                              {s.report.understanding_level_display}
                            </span>
                          </div>
                        </div>

                        <div>
                          <strong className="block text-xs text-[#12355B]">Notions travaillées :</strong>
                          <p className="text-xs sm:text-sm text-slate-700 bg-[#F7FAFC] p-3 rounded-xl border border-slate-200/80 mt-1 leading-relaxed">
                            {s.report.topics_covered}
                          </p>
                        </div>

                        {s.report.next_steps && (
                          <div>
                            <strong className="block text-xs text-[#12355B]">
                              Conseils pour la prochaine séance :
                            </strong>
                            <p className="text-xs text-slate-600 mt-1">{s.report.next_steps}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic">
                        Séance à venir ou compte rendu en attente de validation par le tuteur.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </div>

      {/* MODAL 1 : Carnet de liaison encadré (F11) */}
      {selectedPairingForNotes && (
        <LiaisonNotebookModal
          isOpen={true}
          onClose={() => setSelectedPairingForNotes(null)}
          pairing={selectedPairingForNotes}
        />
      )}

      {/* MODAL 2 : Objectifs pédagogiques (F09) */}
      {selectedPairingForObjectives && (
        <LearningObjectivesModal
          isOpen={true}
          onClose={() => setSelectedPairingForObjectives(null)}
          studentId={selectedPairingForObjectives.student}
          studentName={`${selectedPairingForObjectives.student_details?.first_name} ${selectedPairingForObjectives.student_details?.last_name}`}
          studentCode={selectedPairingForObjectives.student_details?.anonymous_code || ''}
          canEdit={false}
          defaultSubjectId={selectedPairingForObjectives.subject}
          defaultSubjectName={selectedPairingForObjectives.subject_details?.name}
        />
      )}

      {/* MODAL 3 : Demande de changement de bénévole */}
      {changePairing && (
        <div className="fixed inset-0 z-50 bg-[#12355B]/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="jm-hero-scale bg-white rounded-3xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold mb-1.5">
                    <UserX className="w-3.5 h-3.5" /> Changement d&apos;accompagnement
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-[#12355B]">
                    Demande de changement de tuteur
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setChangePairing(null)}
                  aria-label="Fermer la fenêtre"
                  className="p-1 rounded-lg text-slate-400 hover:text-[#12355B] cursor-pointer"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 text-xs space-y-2">
                <div className="flex flex-wrap justify-between gap-2 text-slate-600">
                  <span>Élève concerné(e) :</span>
                  <strong className="text-[#12355B]">
                    {changePairing.student_details?.first_name} {changePairing.student_details?.last_name} (
                    {changePairing.student_details?.anonymous_code})
                  </strong>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-600">
                  <span>Tuteur actuel :</span>
                  <span className="font-semibold text-[#12355B]">
                    {changePairing.volunteer_details?.first_name} {changePairing.volunteer_details?.last_name}
                  </span>
                </div>
                <p className="text-slate-500 pt-2 border-t border-slate-200 leading-relaxed italic">
                  Votre demande sera traitée avec bienveillance par la coordination. Les compétences déjà acquises par votre enfant restent enregistrées.
                </p>
              </div>

              {changeSuccess ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Demande transmise à la coordination pédagogique avec succès.</span>
                </div>
              ) : (
                <form onSubmit={handleRequestChange} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1.5">
                      Motif de votre demande *
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Ex: Les horaires actuels ne conviennent plus à notre organisation, besoin d'un créneau le week-end..."
                      value={changeReason}
                      onChange={(e) => setChangeReason(e.target.value)}
                      className="w-full text-xs sm:text-sm p-3 rounded-xl border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86]"
                    />
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setChangePairing(null)}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={submittingChange || !changeReason.trim()}
                      className="px-5 py-2.5 rounded-xl bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] text-xs font-bold shadow-sm disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <UserX className="w-3.5 h-3.5" />
                      <span>{submittingChange ? 'Envoi...' : 'Envoyer la demande'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
