import React, { useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../api/client';
import { DEFAULT_SUBJECTS, Subject } from '../types';
import { notifySuccess } from '../utils/errorBus';
import { OriginCitySelector } from './OriginResidenceSelector';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Phone,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';

interface FamilyStudentIntakeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  subjectsList?: Subject[];
}

interface IntakeSuccessData {
  student: {
    id: number;
    anonymous_code: string;
    full_name?: string;
    first_name: string;
    last_name: string;
    school_year?: string;
  };
  parent_created: boolean;
  parent_email_placeholder: boolean;
  student_account_created?: boolean;
  notifications_sent: boolean;
  created_by: string;
}

interface BulkImportSummary {
  total_rows: number;
  created_count: number;
  skipped_duplicates_count: number;
  error_count: number;
  send_welcome_notifications: boolean;
  created: Array<{
    row: number;
    anonymous_code: string;
    full_name: string;
    school_year: string;
  }>;
  skipped_duplicates: Array<{
    row: number;
    anonymous_code: string;
    full_name: string;
    school_year: string;
  }>;
  errors: Array<{ row: number; detail: string }>;
}

function getDefaultSchoolYear(): string {
  const now = new Date();
  const start = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

const inputCls =
  'w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white text-[#12355B] placeholder:text-slate-400 focus:outline-none focus:border-[#0E7C86] transition-colors';

const CSV_TEMPLATE = [
  'nom_parent;telephone;email_parent;prenom_eleve;nom_eleve;annee_scolaire;niveau;classe;ile;ville;etablissement;matieres;urgence;format;difficultes;accord_parental',
  'Zainaba Ali;332 14 55;;Amina;Ali;2026-2027;COLLEGE;3ème;NGAZIDJA;Moroni;Collège Al-Kamal;Mathématiques, Français;MEDIUM;EITHER;Soutien hebdomadaire demandé au bureau;oui',
].join('\n');

export const FamilyStudentIntakeModal: React.FC<FamilyStudentIntakeModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  subjectsList,
}) => {
  const [mode, setMode] = useState<'single' | 'import'>('single');
  const [subjects, setSubjects] = useState<Subject[]>(
    subjectsList && subjectsList.length > 0 ? subjectsList : DEFAULT_SUBJECTS
  );

  const [form, setForm] = useState({
    intake_channel: 'OFFICE' as 'OFFICE' | 'PHONE',
    parent_full_name: '',
    parent_phone: '',
    parent_email: '',
    island: 'NGAZIDJA',
    city: '',
    origin_city_id: null as number | null,
    student_first_name: '',
    student_last_name: '',
    student_email: '',
    school_year: getDefaultSchoolYear(),
    school_level: 'COLLEGE',
    grade: '',
    school_name: '',
    birth_year: '',
    subjects_ids: [1] as number[],
    urgency: 'MEDIUM',
    format_preference: 'EITHER',
    availabilities: '',
    difficulties_description: '',
    pedagogical_goals: '',
    parental_consent_granted: true,
    send_welcome_notifications: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [duplicateInfo, setDuplicateInfo] = useState<{
    detail: string;
    code: string;
    fullName: string;
  } | null>(null);
  const [singleResult, setSingleResult] = useState<IntakeSuccessData | null>(null);

  // Import CSV
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importSendNotifications, setImportSendNotifications] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSummary, setImportSummary] = useState<BulkImportSummary | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (subjectsList && subjectsList.length > 0) {
      setSubjects(subjectsList);
      return;
    }
    apiClient
      .get('/pedagogy/subjects/')
      .then((res) => {
        const list = extractResults<Subject>(res.data);
        if (list.length > 0) {
          setSubjects(list);
          setForm((prev) => ({
            ...prev,
            subjects_ids: prev.subjects_ids.length > 0 ? prev.subjects_ids : [list[0].id],
          }));
        }
      })
      .catch(() => {});
  }, [isOpen, subjectsList]);

  if (!isOpen) return null;

  const toggleSubject = (id: number) => {
    setForm((prev) => ({
      ...prev,
      subjects_ids: prev.subjects_ids.includes(id)
        ? prev.subjects_ids.filter((item) => item !== id)
        : [...prev.subjects_ids, id],
    }));
  };

  const resetSingleForm = () => {
    setForm({
      intake_channel: 'OFFICE',
      parent_full_name: '',
      parent_phone: '',
      parent_email: '',
      island: 'NGAZIDJA',
      city: '',
      origin_city_id: null,
      student_first_name: '',
      student_last_name: '',
      student_email: '',
      school_year: getDefaultSchoolYear(),
      school_level: 'COLLEGE',
      grade: '',
      school_name: '',
      birth_year: '',
      subjects_ids: subjects[0]?.id ? [subjects[0].id] : [1],
      urgency: 'MEDIUM',
      format_preference: 'EITHER',
      availabilities: '',
      difficulties_description: '',
      pedagogical_goals: '',
      parental_consent_granted: true,
      send_welcome_notifications: false,
    });
    setErrorMsg('');
    setDuplicateInfo(null);
    setSingleResult(null);
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setDuplicateInfo(null);
    setSingleResult(null);

    if (form.subjects_ids.length === 0) {
      setErrorMsg('Sélectionnez au moins une matière.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<IntakeSuccessData>('/pedagogy/intake/', form);
      setSingleResult(res.data);
      notifySuccess(
        `Dossier Famille & Élève enregistré (${res.data.student.anonymous_code}).`
      );
      onSuccess?.();
    } catch (err: any) {
      if (err?.response?.status === 409 && err?.response?.data?.code === 'DUPLICATE_STUDENT') {
        const existing = err.response.data.existing_student || {};
        setDuplicateInfo({
          detail: err.response.data.detail,
          code: existing.anonymous_code || '',
          fullName: existing.full_name || `${existing.first_name || ''} ${existing.last_name || ''}`.trim(),
        });
      } else {
        setErrorMsg(formatApiError(err, "Impossible d'enregistrer le dossier Famille & Élève."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([`\uFEFF${CSV_TEMPLATE}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'modele_import_familles_eleves.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleBulkImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError('');
    setImportSummary(null);

    if (!csvFile) {
      setImportError('Veuillez sélectionner un fichier CSV à importer.');
      return;
    }

    const fd = new FormData();
    fd.append('file', csvFile);
    fd.append('send_welcome_notifications', importSendNotifications ? 'true' : 'false');

    setImporting(true);
    try {
      const res = await apiClient.post<BulkImportSummary>('/pedagogy/intake/import/', fd);
      setImportSummary(res.data);
      if (res.data.created_count > 0) {
        notifySuccess(`${res.data.created_count} dossier(s) Famille & Élève importé(s).`);
        onSuccess?.();
      }
    } catch (err) {
      setImportError(formatApiError(err, "Erreur lors de l'import du fichier CSV."));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="family-intake-modal-title"
      className="fixed inset-0 z-50 bg-[#12355B]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="bg-white rounded-3xl border border-slate-200 max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="family-intake-modal-title"
                className="font-display font-bold text-base sm:text-lg text-[#12355B] truncate"
              >
                Nouvelle inscription / Famille &amp; Élève
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                Guichet bureau, appel téléphonique ou import CSV avec dédoublonnage automatique
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d'inscription"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Onglets : Saisie unique vs Import massif */}
          <div className="flex flex-wrap gap-2 p-1 bg-slate-100 rounded-2xl w-fit">
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                mode === 'single'
                  ? 'bg-[#12355B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#12355B]'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              Saisie bureau / téléphone
            </button>
            <button
              type="button"
              onClick={() => setMode('import')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                mode === 'import'
                  ? 'bg-[#12355B] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#12355B]'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Import massif (CSV)
            </button>
          </div>

          {mode === 'single' ? (
            <form onSubmit={handleSingleSubmit} className="space-y-5">
              {singleResult && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Dossier créé : {singleResult.student.first_name} {singleResult.student.last_name} (
                      <span className="font-mono">{singleResult.student.anonymous_code}</span>)
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800">
                    Opérateur tracé : <strong>{singleResult.created_by}</strong> •{' '}
                    {singleResult.notifications_sent
                      ? 'Notifications envoyées'
                      : 'Aucune notification envoyée (mode silencieux)'}
                  </p>
                  <button
                    type="button"
                    onClick={resetSingleForm}
                    className="text-xs font-bold text-[#0A6B74] hover:underline cursor-pointer"
                  >
                    + Saisir un autre élève ou une autre famille
                  </button>
                </div>
              )}

              {duplicateInfo && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Dédoublonnage activé — Élève déjà inscrit ({duplicateInfo.code})</span>
                  </div>
                  <p>{duplicateInfo.detail}</p>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Bloc 1 : Canal & Famille */}
              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
                    1. Parent / Représentant légal
                  </h3>
                  <select
                    aria-label="Canal d'inscription"
                    value={form.intake_channel}
                    onChange={(e) =>
                      setForm({ ...form, intake_channel: e.target.value as 'OFFICE' | 'PHONE' })
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#12355B]"
                  >
                    <option value="OFFICE">Visite au bureau (Guichet)</option>
                    <option value="PHONE">Appel téléphonique / WhatsApp</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Nom complet du parent / tuteur *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Zainaba Ali"
                      value={form.parent_full_name}
                      onChange={(e) => setForm({ ...form, parent_full_name: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Téléphone / WhatsApp * (clé de dédoublonnage)
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="Ex: +269 332 14 55 ou 332 14 55"
                      value={form.parent_phone}
                      onChange={(e) => setForm({ ...form, parent_phone: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Adresse e-mail (optionnelle)
                    </label>
                    <input
                      type="email"
                      placeholder="Laisser vide si la famille n'a pas d'e-mail"
                      value={form.parent_email}
                      onChange={(e) => setForm({ ...form, parent_email: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div
                    className="sm:col-span-2 rounded-2xl p-3.5 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--jm-surface)',
                      border: '1px solid var(--jm-border)',
                    }}
                  >
                    <span className="block text-[11px] font-bold uppercase tracking-wider jm-apple-muted">
                      Résidence actuelle
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--jm-text)' }}>
                          Île (résidence) *
                        </label>
                        <select
                          value={form.island}
                          onChange={(e) => setForm({ ...form, island: e.target.value })}
                          className="w-full jm-apple-input px-3 py-2 text-xs sm:text-sm"
                        >
                          <option value="NGAZIDJA">Ngazidja</option>
                          <option value="NDZUWANI">Ndzuwani</option>
                          <option value="MWALI">Mwali</option>
                          <option value="FRANCE">Diaspora</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--jm-text)' }}>
                          Ville / Village (résidence) *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Moroni"
                          value={form.city}
                          onChange={(e) => setForm({ ...form, city: e.target.value })}
                          className="w-full jm-apple-input px-3 py-2 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <OriginCitySelector
                  originCityId={form.origin_city_id}
                  onChangeOriginCity={(id) => setForm({ ...form, origin_city_id: id })}
                  label="Île et ville d'origine (rattachement territorial)"
                />
              </div>

              {/* Bloc 2 : Élève */}
              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
                  2. Élève &amp; Année scolaire
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Prénom *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Amina"
                      value={form.student_first_name}
                      onChange={(e) => setForm({ ...form, student_first_name: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Nom *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Ali"
                      value={form.student_last_name}
                      onChange={(e) => setForm({ ...form, student_last_name: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Année scolaire *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="2026-2027"
                      value={form.school_year}
                      onChange={(e) => setForm({ ...form, school_year: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Niveau *</label>
                    <select
                      value={form.school_level}
                      onChange={(e) => setForm({ ...form, school_level: e.target.value })}
                      className={inputCls}
                    >
                      <option value="PRIMAIRE">Primaire</option>
                      <option value="COLLEGE">Collège</option>
                      <option value="LYCEE">Lycée</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Classe *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: CM2, 3ème, Tle"
                      value={form.grade}
                      onChange={(e) => setForm({ ...form, grade: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Établissement
                    </label>
                    <input
                      type="text"
                      placeholder="Optionnel"
                      value={form.school_name}
                      onChange={(e) => setForm({ ...form, school_name: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-[#12355B] mb-1">
                      Adresse e-mail de l&apos;élève (optionnelle)
                    </label>
                    <input
                      type="email"
                      placeholder="Laisser vide si l'élève n'a pas d'e-mail (sinon un lien d'activation lui est envoyé)"
                      value={form.student_email}
                      onChange={(e) => setForm({ ...form, student_email: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>

              {/* Bloc 3 : Matières & besoins */}
              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
                  3. Besoins pédagogiques &amp; Notifications
                </h3>

                <div>
                  <span className="block text-xs font-bold text-[#12355B] mb-1.5">
                    Matières concernées *
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {subjects.map((subj) => {
                      const active = form.subjects_ids.includes(subj.id);
                      return (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => toggleSubject(subj.id)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#12355B] text-white border-[#12355B]'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-[#0E7C86]'
                          }`}
                        >
                          {subj.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Urgence</label>
                    <select
                      value={form.urgency}
                      onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                      className={inputCls}
                    >
                      <option value="LOW">Faible / Soutien continu</option>
                      <option value="MEDIUM">Moyenne / Lacunes constatées</option>
                      <option value="HIGH">Élevée / Difficultés majeures</option>
                      <option value="EXAM">Urgence Examen (Brevet / Bac)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#12355B] mb-1">Format</label>
                    <select
                      value={form.format_preference}
                      onChange={(e) => setForm({ ...form, format_preference: e.target.value })}
                      className={inputCls}
                    >
                      <option value="EITHER">Présentiel ou visio</option>
                      <option value="IN_PERSON">Présentiel uniquement</option>
                      <option value="REMOTE">Visio (à distance)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Difficultés observées / notes d&apos;accueil
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Demande formulée au bureau par la maman, difficultés en calcul et lecture..."
                    value={form.difficulties_description}
                    onChange={(e) => setForm({ ...form, difficulties_description: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <label className="flex items-start gap-2 text-xs text-[#12355B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.parental_consent_granted}
                      onChange={(e) =>
                        setForm({ ...form, parental_consent_granted: e.target.checked })
                      }
                      className="mt-0.5 accent-[#0E7C86]"
                    />
                    <span>
                      <strong>Accord parental confirmé</strong> au bureau / par téléphone pour
                      l&apos;accompagnement de l&apos;élève mineur.
                    </span>
                  </label>

                  <label className="flex items-start gap-2 text-xs text-[#12355B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.send_welcome_notifications}
                      onChange={(e) =>
                        setForm({ ...form, send_welcome_notifications: e.target.checked })
                      }
                      className="mt-0.5 accent-[#0E7C86]"
                    />
                    <span>
                      <strong>Envoyer les e-mails de confirmation et d&apos;activation</strong> (parent
                      et élève si leurs e-mails sont renseignés + alerte coordination)
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold shadow disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Enregistrement...' : 'Créer le dossier Famille & Élève'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleBulkImportSubmit} className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200 space-y-3 text-xs text-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#12355B] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#0E7C86]" />
                    <span>Import massif avec dédoublonnage strict</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-[#0E7C86] text-[#12355B] font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0E7C86]" />
                    Télécharger le modèle CSV
                  </button>
                </div>
                <p>
                  Clé de dédoublonnage appliquée à chaque ligne :{' '}
                  <strong>téléphone normalisé + nom/prénom élève + année scolaire</strong>. Les
                  doublons sont ignorés sans créer de fiche supplémentaire.
                </p>

                <div>
                  <label className="block text-xs font-bold text-[#12355B] mb-1">
                    Fichier CSV UTF-8 (séparateur « ; » ou « , »)
                  </label>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    aria-label="Fichier CSV des familles"
                    onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#12355B] file:text-white hover:file:bg-[#0E7C86]"
                  />
                </div>

                <label className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importSendNotifications}
                    onChange={(e) => setImportSendNotifications(e.target.checked)}
                    className="mt-0.5 accent-[#0E7C86]"
                  />
                  <span>
                    <strong>Déclencher les notifications/e-mails pendant l&apos;import</strong>{' '}
                    (décoché par défaut pour éviter tout envoi en rafale lors d&apos;un import
                    massif).
                  </span>
                </label>
              </div>

              {importError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {importError}
                </div>
              )}

              {importSummary && (
                <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
                  <div className="font-bold text-[#12355B]">
                    Bilan d&apos;import ({importSummary.total_rows} ligne(s))
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 font-bold">
                      {importSummary.created_count} créé(s)
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50 text-amber-800 font-bold">
                      {importSummary.skipped_duplicates_count} doublon(s) ignoré(s)
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 text-rose-800 font-bold">
                      {importSummary.error_count} erreur(s)
                    </div>
                  </div>
                  {importSummary.errors.length > 0 && (
                    <ul className="list-disc pl-4 text-rose-700 space-y-0.5">
                      {importSummary.errors.map((errItem) => (
                        <li key={errItem.row}>
                          Ligne {errItem.row} : {errItem.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={importing || !csvFile}
                  className="px-5 py-2.5 rounded-xl bg-[#12355B] hover:bg-[#0E7C86] text-white text-xs font-bold shadow disabled:opacity-50 cursor-pointer"
                >
                  {importing ? 'Import en cours...' : "Lancer l'import CSV"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
