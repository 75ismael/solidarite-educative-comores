import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, extractResults, formatApiError } from '../../../api/client';
import { useAuth } from '../../../context/AuthContext';
import {
  CityEntity,
  IslandEntity,
  OfficeEntity,
  OfficeUserEntity,
  TerritorialReportEntity,
  TerritorialScopeInfo,
} from '../../../types';
import { notifyError, notifySuccess } from '../../../utils/errorBus';
import {
  Building2,
  CheckCircle2,
  FileText,
  Globe2,
  GraduationCap,
  HeartHandshake,
  MapPin,
  Plus,
  RefreshCw,
  Send,
  Shield,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';

interface DashboardSummary {
  scope: TerritorialScopeInfo;
  summary: {
    total_students: number;
    registered_students: number;
    validated_students: number;
    pending_validation_students: number;
    mentored_students: number;
    students_without_mentor: number;
    total_mentors: number;
    verified_mentors: number;
    available_mentors: number;
    active_offices: number;
    active_pairings: number;
    cross_territory_pairings: number;
    reports_total: number;
    reports_pending_ack: number;
    unassigned_students_count: number;
    unassigned_mentors_count: number;
  };
  sessions_stats: {
    total: number;
    completed: number;
    scheduled: number;
    missed: number;
  };
  students_by_island: { island_id: number; island_code: string; island_name: string; count: number }[];
  mentors_by_island: { island_id: number; island_code: string; island_name: string; count: number }[];
  cities_breakdown: {
    city_id: number;
    city_name: string;
    island_id: number;
    island_code: string;
    island_name: string;
    students_count: number;
    mentors_count: number;
    has_municipal_office: boolean;
  }[];
  offices_activity: {
    id: number;
    code: string;
    name: string;
    office_type: 'ISLAND' | 'MUNICIPAL';
    office_type_display: string;
    island_name: string;
    city_name: string;
    is_active: boolean;
    managers_count: number;
    students_count: number;
    mentors_count: number;
    active_pairings_count: number;
  }[];
}

interface UnassignedData {
  students: {
    id: number;
    anonymous_code: string;
    full_name: string;
    grade: string;
    residence_island: string;
    residence_city: string;
    origin_city_id: number | null;
    origin_city_name: string;
    origin_verified: boolean;
    registration_status: string;
  }[];
  mentors: {
    id: number;
    user_id: number;
    full_name: string;
    email: string;
    residence_island: string;
    residence_city: string;
    origin_city_id: number | null;
    origin_city_name: string;
    origin_verified: boolean;
    verification_status: string;
  }[];
}

export const TerritoriesAdminTab: React.FC = () => {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState<'stats' | 'offices' | 'reports' | 'unassigned'>('stats');
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [islands, setIslands] = useState<IslandEntity[]>([]);
  const [cities, setCities] = useState<CityEntity[]>([]);
  const [offices, setOffices] = useState<OfficeEntity[]>([]);
  const [officeUsers, setOfficeUsers] = useState<OfficeUserEntity[]>([]);
  const [reports, setReports] = useState<TerritorialReportEntity[]>([]);
  const [unassigned, setUnassigned] = useState<UnassignedData | null>(null);

  const [islandFilter, setIslandFilter] = useState<string>('');
  const [cityFilter, setCityFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Formulaire création bureau
  const [showOfficeModal, setShowOfficeModal] = useState(false);
  const [officeForm, setOfficeForm] = useState({
    name: '',
    office_type: 'MUNICIPAL' as 'ISLAND' | 'MUNICIPAL',
    island: '',
    city: '',
    email: '',
    phone: '',
    address: '',
    description: '',
  });
  const [newCityName, setNewCityName] = useState('');
  const [newCityIsland, setNewCityIsland] = useState('');

  // Formulaire création / affectation responsable
  const [showManagerModal, setShowManagerModal] = useState(false);
  const [managerForm, setManagerForm] = useState({
    office_id: '',
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    title: '',
    can_validate_registrations: true,
    can_manage_municipal_offices: false,
    can_assign_mentors: true,
    can_authorize_cross_territory: false,
    can_view_reports: true,
    can_submit_reports: true,
    can_manage_staff: false,
  });

  // Formulaire rapport municipal -> insulaire
  const [reportForm, setReportForm] = useState({
    office: '',
    period_label: '',
    title: '',
    summary: '',
    challenges: '',
    recommendations: '',
  });
  const [submittingReport, setSubmittingReport] = useState(false);

  // Rattachement d'origine (Admin national)
  const [selectedCityByEntity, setSelectedCityByEntity] = useState<Record<string, string>>({});

  const scope = dashboard?.scope || user?.territorial_scope;
  const isNational = Boolean(
    scope?.is_national || user?.role === 'ADMIN' || user?.role === 'TECH' || user?.is_superuser
  );
  const isIslandLevel = scope?.level === 'ISLAND';
  const isMunicipalLevel = scope?.level === 'MUNICIPAL';
  const canManageOffices = isNational || Boolean(isIslandLevel && scope?.permissions?.can_manage_municipal_offices);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const params = new URLSearchParams();
      if (islandFilter && isNational) params.set('island_id', islandFilter);
      if (cityFilter && (isNational || isIslandLevel)) params.set('city_id', cityFilter);
      const query = params.toString() ? `?${params.toString()}` : '';

      const [dashRes, islRes, cityRes, offRes, ouRes, repRes] = await Promise.all([
        apiClient.get<DashboardSummary>(`/territories/dashboard/${query}`),
        apiClient.get<IslandEntity[]>('/territories/islands/'),
        apiClient.get<CityEntity[]>('/territories/cities/'),
        apiClient.get<OfficeEntity[]>('/territories/offices/'),
        apiClient.get<OfficeUserEntity[]>('/territories/office-users/'),
        apiClient.get<TerritorialReportEntity[]>('/territories/reports/'),
      ]);

      setDashboard(dashRes.data);
      const islList = extractResults<IslandEntity>(islRes.data);
      const cityList = extractResults<CityEntity>(cityRes.data);
      const offList = extractResults<OfficeEntity>(offRes.data);
      setIslands(islList);
      setCities(cityList);
      setOffices(offList);
      setOfficeUsers(extractResults<OfficeUserEntity>(ouRes.data));
      setReports(extractResults<TerritorialReportEntity>(repRes.data));

      if (islList.length > 0 && !newCityIsland) {
        setNewCityIsland(String(islList[0].id));
      }
      if (offList.length > 0 && !reportForm.office) {
        const ownOffice = dashRes.data.scope.primary_office?.id || offList[0].id;
        setReportForm((prev) => ({ ...prev, office: String(ownOffice) }));
      }

      if (dashRes.data.scope.is_national) {
        const unassRes = await apiClient.get<UnassignedData>('/territories/unassigned-origins/');
        setUnassigned(unassRes.data);
      }
    } catch (err) {
      notifyError(err, 'Erreur lors du chargement des données territoriales.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [islandFilter, cityFilter, isNational, isIslandLevel]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCityName.trim() || !newCityIsland) return;
    try {
      await apiClient.post('/territories/cities/', {
        name: newCityName.trim(),
        island: Number(newCityIsland),
      });
      setNewCityName('');
      notifySuccess('Ville ajoutée au référentiel territorial.');
      void loadAll();
    } catch (err) {
      notifyError(err, 'Impossible de créer la ville.');
    }
  };

  const handleCreateOffice = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/territories/offices/', {
        name: officeForm.name.trim(),
        office_type: officeForm.office_type,
        island: officeForm.office_type === 'ISLAND' ? Number(officeForm.island) : null,
        city: officeForm.office_type === 'MUNICIPAL' ? Number(officeForm.city) : null,
        email: officeForm.email.trim(),
        phone: officeForm.phone.trim(),
        address: officeForm.address.trim(),
        description: officeForm.description.trim(),
      });
      setShowOfficeModal(false);
      setOfficeForm({
        name: '',
        office_type: 'MUNICIPAL',
        island: '',
        city: '',
        email: '',
        phone: '',
        address: '',
        description: '',
      });
      notifySuccess('Bureau territorial créé avec succès.');
      void loadAll();
    } catch (err) {
      notifyError(err, 'Erreur lors de la création du bureau.');
    }
  };

  const handleToggleOfficeActive = async (office: OfficeEntity) => {
    try {
      await apiClient.patch(`/territories/offices/${office.id}/`, {
        is_active: !office.is_active,
      });
      notifySuccess(office.is_active ? 'Bureau désactivé.' : 'Bureau réactivé.');
      void loadAll();
    } catch (err) {
      notifyError(err, 'Impossible de modifier le statut du bureau.');
    }
  };

  const handleCreateManager = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/territories/managers/', {
        ...managerForm,
        office_id: Number(managerForm.office_id),
      });
      setShowManagerModal(false);
      setManagerForm({
        office_id: '',
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        password: '',
        title: '',
        can_validate_registrations: true,
        can_manage_municipal_offices: false,
        can_assign_mentors: true,
        can_authorize_cross_territory: false,
        can_view_reports: true,
        can_submit_reports: true,
        can_manage_staff: false,
      });
      notifySuccess('Compte responsable créé et rattaché au bureau.');
      void loadAll();
    } catch (err) {
      notifyError(err, 'Impossible de créer le responsable.');
    }
  };

  const handleTogglePermission = async (
    assignment: OfficeUserEntity,
    field: keyof Pick<
      OfficeUserEntity,
      | 'can_validate_registrations'
      | 'can_manage_municipal_offices'
      | 'can_assign_mentors'
      | 'can_authorize_cross_territory'
      | 'can_view_reports'
      | 'can_submit_reports'
      | 'can_manage_staff'
      | 'is_active'
    >
  ) => {
    try {
      await apiClient.patch(`/territories/office-users/${assignment.id}/`, {
        [field]: !assignment[field],
      });
      notifySuccess('Autorisation mise à jour.');
      void loadAll();
    } catch (err) {
      notifyError(err, "Modification d'autorisation refusée.");
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportForm.office || !reportForm.title.trim() || !reportForm.summary.trim()) return;
    setSubmittingReport(true);
    try {
      await apiClient.post('/territories/reports/', {
        office: Number(reportForm.office),
        period_label: reportForm.period_label.trim() || 'Période en cours',
        title: reportForm.title.trim(),
        summary: reportForm.summary.trim(),
        challenges: reportForm.challenges.trim(),
        recommendations: reportForm.recommendations.trim(),
        status: 'SUBMITTED',
      });
      setReportForm((prev) => ({
        ...prev,
        period_label: '',
        title: '',
        summary: '',
        challenges: '',
        recommendations: '',
      }));
      notifySuccess('Rapport transmis au bureau insulaire.');
      void loadAll();
    } catch (err) {
      notifyError(err, 'Erreur lors de la transmission du rapport.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleAcknowledgeReport = async (reportId: number) => {
    try {
      await apiClient.patch(`/territories/reports/${reportId}/`, {
        status: 'ACKNOWLEDGED',
        review_notes: 'Rapport visé et pris en compte.',
      });
      notifySuccess('Rapport visé avec succès.');
      void loadAll();
    } catch (err) {
      notifyError(err, 'Action impossible.');
    }
  };

  const handleAssignOrigin = async (entityType: 'student' | 'mentor', entityId: number) => {
    const key = `${entityType}-${entityId}`;
    const cityId = selectedCityByEntity[key];
    if (!cityId) {
      notifyError(null, "Sélectionnez d'abord une ville d'origine.");
      return;
    }
    try {
      await apiClient.post('/territories/unassigned-origins/assign/', {
        entity_type: entityType,
        entity_id: entityId,
        origin_city_id: Number(cityId),
        verify: true,
      });
      notifySuccess("Ville d'origine vérifiée et rattachée.");
      void loadAll();
    } catch (err) {
      notifyError(err, 'Erreur lors du rattachement territorial.');
    }
  };

  if (loading || !dashboard) {
    return (
      <div className="jm-apple-card p-8 text-center text-sm jm-apple-muted">
        Chargement de la gestion territoriale...
      </div>
    );
  }

  const availableCitiesForFilter = isNational
    ? islandFilter
      ? cities.filter((c) => String(c.island) === islandFilter)
      : cities
    : isIslandLevel
      ? cities.filter((c) => scope?.island_ids?.includes(c.island))
      : [];

  return (
    <div className="space-y-6">
      {/* Sous-navigation Segmented Control & Filtres territoriaux autorisés */}
      <div className="jm-apple-card p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="jm-apple-segmented !flex-nowrap overflow-x-auto no-scrollbar max-w-full" role="tablist" aria-label="Vues territoriales">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'stats'}
              onClick={() => setSubTab('stats')}
              className={`jm-apple-segment shrink-0 whitespace-nowrap ${subTab === 'stats' ? 'jm-apple-segment-active' : ''}`}
            >
              Statistiques territoriales
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'offices'}
              onClick={() => setSubTab('offices')}
              className={`jm-apple-segment shrink-0 whitespace-nowrap ${subTab === 'offices' ? 'jm-apple-segment-active' : ''}`}
            >
              Bureaux &amp; Responsables ({offices.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'reports'}
              onClick={() => setSubTab('reports')}
              className={`jm-apple-segment shrink-0 whitespace-nowrap ${subTab === 'reports' ? 'jm-apple-segment-active' : ''}`}
            >
              Rapports ({reports.length})
            </button>
            {isNational && (
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'unassigned'}
                onClick={() => setSubTab('unassigned')}
                className={`jm-apple-segment shrink-0 whitespace-nowrap ${subTab === 'unassigned' ? 'jm-apple-segment-active' : ''}`}
              >
                Origines à rattacher ({dashboard.summary.unassigned_students_count + dashboard.summary.unassigned_mentors_count})
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadAll()}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--jm-surface-subtle)',
              border: '1px solid var(--jm-border)',
              color: 'var(--jm-text)',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>

        {/* Filtres par île et par ville UNIQUEMENT pour les utilisateurs autorisés */}
        {(isNational || isIslandLevel) && (
          <div
            className="flex flex-wrap items-center gap-3 pt-3 border-t"
            style={{ borderColor: 'var(--jm-border)' }}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
              Filtres autorisés :
            </span>
            {isNational && (
              <select
                aria-label="Filtrer par île"
                value={islandFilter}
                onChange={(e) => {
                  setIslandFilter(e.target.value);
                  setCityFilter('');
                }}
                className="jm-apple-input px-3.5 py-2 text-xs font-semibold"
              >
                <option value="">Toutes les îles (Comores)</option>
                {islands.map((isl) => (
                  <option key={isl.id} value={isl.id}>
                    {isl.name}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filtrer par ville"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="jm-apple-input px-3.5 py-2 text-xs font-semibold"
            >
              <option value="">
                {isNational ? 'Toutes les villes' : 'Toutes les villes de mon île'}
              </option>
              {availableCitiesForFilter.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.island_code})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 1. STATISTIQUES */}
      {subTab === 'stats' && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1 sm:space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
                <span>Élèves {isMunicipalLevel ? 'de la ville' : isIslandLevel ? "de l'île" : 'nationaux'}</span>
                <GraduationCap className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
              </div>
              <div className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                {dashboard.summary.total_students}
              </div>
              <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                {dashboard.summary.validated_students} validés • {dashboard.summary.pending_validation_students} en attente
              </p>
            </div>

            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1 sm:space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
                <span>Accompagnement</span>
                <HeartHandshake className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
              </div>
              <div className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-accent)' }}>
                {dashboard.summary.mentored_students}
              </div>
              <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                {dashboard.summary.students_without_mentor} sans mentor • {dashboard.summary.cross_territory_pairings} hors commune
              </p>
            </div>

            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1 sm:space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
                <span>Mentors</span>
                <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
              </div>
              <div className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                {dashboard.summary.total_mentors}
              </div>
              <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                {dashboard.summary.verified_mentors} vérifiés • {dashboard.summary.available_mentors} disponibles
              </p>
            </div>

            <div className="jm-apple-card p-3.5 sm:p-5 space-y-1 sm:space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-1 text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
                <span>Séances réalisées</span>
                <Building2 className="w-4 h-4 shrink-0" style={{ color: 'var(--jm-accent)' }} />
              </div>
              <div className="text-2xl sm:text-3xl font-display font-bold" style={{ color: 'var(--jm-text)' }}>
                {dashboard.sessions_stats.completed} / {dashboard.sessions_stats.total}
              </div>
              <p className="text-[11px] sm:text-xs jm-apple-muted leading-snug">
                {dashboard.summary.active_offices} bureau(x) actif(s)
              </p>
            </div>
          </div>

          {isNational && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="jm-apple-card p-5 sm:p-6 space-y-3.5">
                <h4 className="font-display font-bold flex items-center gap-2 text-sm" style={{ color: 'var(--jm-text)' }}>
                  <Globe2 className="w-4 h-4" style={{ color: 'var(--jm-accent)' }} />
                  Répartition par île (Élèves &amp; Mentors)
                </h4>
                <div className="space-y-2.5">
                  {dashboard.students_by_island.map((row) => {
                    const mentorRow = dashboard.mentors_by_island.find(
                      (m) => m.island_id === row.island_id
                    );
                    return (
                      <div
                        key={row.island_id}
                        className="jm-apple-card-subtle flex items-center justify-between p-3.5 text-xs"
                      >
                        <span className="font-semibold" style={{ color: 'var(--jm-text)' }}>{row.island_name}</span>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-full font-semibold jm-apple-badge-cross">
                            {row.count} élève(s)
                          </span>
                          <span className="px-2.5 py-1 rounded-full font-semibold jm-apple-badge-verified">
                            {mentorRow?.count || 0} mentor(s)
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="jm-apple-card p-5 sm:p-6 space-y-3.5">
                <h4 className="font-display font-bold flex items-center gap-2 text-sm" style={{ color: 'var(--jm-text)' }}>
                  <Building2 className="w-4 h-4" style={{ color: 'var(--jm-accent)' }} />
                  Activités des bureaux ({dashboard.offices_activity.length})
                </h4>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {dashboard.offices_activity.map((off) => (
                    <div
                      key={off.id}
                      className="jm-apple-card-subtle flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold" style={{ color: 'var(--jm-text)' }}>{off.name}</span>
                        <span className="block text-[11px] jm-apple-muted">
                          {off.office_type_display} • {off.city_name || off.island_name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="px-2.5 py-0.5 rounded-full font-semibold" style={{ backgroundColor: 'var(--jm-surface)', border: '1px solid var(--jm-border)' }}>
                          {off.students_count} él.
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full font-semibold" style={{ backgroundColor: 'var(--jm-surface)', border: '1px solid var(--jm-border)' }}>
                          {off.mentors_count} men.
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full font-semibold jm-apple-badge-verified">
                          {off.active_pairings_count} bin.
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(isNational || isIslandLevel) && dashboard.cities_breakdown.length > 0 && (
            <div className="jm-apple-card p-5 sm:p-6 space-y-3.5">
              <h4 className="font-display font-bold flex items-center gap-2 text-sm" style={{ color: 'var(--jm-text)' }}>
                <MapPin className="w-4 h-4" style={{ color: 'var(--jm-accent)' }} />
                Répartition par ville
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {dashboard.cities_breakdown.map((c) => (
                  <div
                    key={c.city_id}
                    className="jm-apple-card-subtle p-3.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-semibold" style={{ color: 'var(--jm-text)' }}>{c.city_name}</div>
                      <div className="text-[11px] jm-apple-muted">
                        {c.island_name} {c.has_municipal_office ? '• Bureau municipal' : ''}
                      </div>
                    </div>
                    <div className="text-right font-semibold">
                      <div style={{ color: 'var(--jm-text)' }}>{c.students_count} él.</div>
                      <div style={{ color: 'var(--jm-accent)' }}>{c.mentors_count} men.</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. GESTION DES BUREAUX & RESPONSABLES */}
      {subTab === 'offices' && (
        <div className="space-y-6">
          {canManageOffices && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <form onSubmit={handleCreateCity} className="flex flex-wrap items-center gap-2">
                <select
                  value={newCityIsland}
                  onChange={(e) => setNewCityIsland(e.target.value)}
                  disabled={!isNational}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-[#12355B]"
                >
                  {islands
                    .filter((isl) => isNational || scope?.island_ids?.includes(isl.id))
                    .map((isl) => (
                      <option key={isl.id} value={isl.id}>
                        {isl.name}
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  placeholder="Nouvelle ville..."
                  value={newCityName}
                  onChange={(e) => setNewCityName(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white text-[#12355B]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#12355B]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter une ville
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowOfficeModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs font-bold"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  Créer un bureau
                </button>
                {isNational && (
                  <button
                    type="button"
                    onClick={() => {
                      setManagerForm((prev) => ({
                        ...prev,
                        office_id: offices[0] ? String(offices[0].id) : '',
                      }));
                      setShowManagerModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#12355B] hover:bg-[#0D2744] text-white text-xs font-bold"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#FFB627]" />
                    Créer &amp; affecter un responsable
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offices.map((office) => (
              <div
                key={office.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-[#12355B]">
                        {office.code}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          office.office_type === 'ISLAND'
                            ? 'bg-[#12355B] text-white'
                            : 'bg-[#EAF7F8] text-[#0A6B74]'
                        }`}
                      >
                        {office.office_type_display}
                      </span>
                      {!office.is_active && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                          Désactivé
                        </span>
                      )}
                    </div>
                    <h4 className="font-display font-bold text-[#12355B] mt-1">{office.name}</h4>
                    <p className="text-xs text-slate-500">
                      {office.city_name ? `${office.city_name} • ` : ''}
                      {office.effective_island_name}
                    </p>
                  </div>

                  {canManageOffices && (isNational || office.office_type === 'MUNICIPAL') && (
                    <button
                      type="button"
                      onClick={() => void handleToggleOfficeActive(office)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                        office.is_active
                          ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {office.is_active ? 'Désactiver' : 'Réactiver'}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 rounded-xl p-2 text-[11px]">
                  <div>
                    <div className="font-extrabold text-[#12355B]">{office.managers_count || 0}</div>
                    <div className="text-slate-500">Resp.</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-[#12355B]">{office.students_count || 0}</div>
                    <div className="text-slate-500">Élèves</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-[#0E7C86]">{office.mentors_count || 0}</div>
                    <div className="text-slate-500">Mentors</div>
                  </div>
                  <div>
                    <div className="font-extrabold text-emerald-700">{office.active_pairings_count || 0}</div>
                    <div className="text-slate-500">Binômes</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Liste & permissions des responsables rattachés (tableau aéré sans bordures verticales) */}
          <div className="jm-apple-card p-5 sm:p-6 space-y-4">
            <h4 className="font-display font-bold flex items-center gap-2 text-sm" style={{ color: 'var(--jm-text)' }}>
              <Shield className="w-4 h-4" style={{ color: 'var(--jm-accent)' }} />
              Responsables affectés et autorisations ({officeUsers.length})
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs border-collapse">
                <thead>
                  <tr
                    className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted border-b"
                    style={{ borderColor: 'var(--jm-border)' }}
                  >
                    <th className="py-3 px-3">Responsable</th>
                    <th className="py-3 px-3">Bureau</th>
                    <th className="py-3 px-3 text-center">Valider dossiers</th>
                    <th className="py-3 px-3 text-center">Bureaux mun.</th>
                    <th className="py-3 px-3 text-center">Affecter mentors</th>
                    <th className="py-3 px-3 text-center">Hors commune/île</th>
                    <th className="py-3 px-3 text-center">Actif</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--jm-border)' }}>
                  {officeUsers.map((ou) => {
                    const canEditPerm =
                      ou.user !== user?.id &&
                      (isNational ||
                        (isIslandLevel &&
                          scope?.permissions?.can_manage_staff &&
                          ou.office_type === 'MUNICIPAL'));
                    return (
                      <tr
                        key={ou.id}
                        className="transition-colors hover:bg-slate-500/5"
                        style={{ borderColor: 'var(--jm-border)' }}
                      >
                        <td className="py-3.5 px-3">
                          <div className="font-semibold" style={{ color: 'var(--jm-text)' }}>{ou.user_name}</div>
                          <div className="text-[11px] jm-apple-muted">{ou.user_email}</div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-medium" style={{ color: 'var(--jm-text)' }}>{ou.office_name}</div>
                          <div className="text-[11px] jm-apple-muted">
                            {ou.city_name || ou.island_name}
                          </div>
                        </td>
                        {(
                          [
                            'can_validate_registrations',
                            'can_manage_municipal_offices',
                            'can_assign_mentors',
                            'can_authorize_cross_territory',
                            'is_active',
                          ] as const
                        ).map((permField) => (
                          <td key={permField} className="py-3.5 px-3 text-center">
                            <button
                              type="button"
                              disabled={!canEditPerm}
                              onClick={() => void handleTogglePermission(ou, permField)}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold disabled:opacity-50 cursor-pointer ${
                                ou[permField]
                                  ? 'jm-apple-badge-verified'
                                  : 'jm-apple-muted'
                              }`}
                              style={
                                !ou[permField]
                                  ? {
                                      backgroundColor: 'var(--jm-surface-subtle)',
                                      border: '1px solid var(--jm-border)',
                                    }
                                  : undefined
                              }
                            >
                              {ou[permField] ? 'Oui' : 'Non'}
                            </button>
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                  {officeUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center jm-apple-muted">
                        Aucun responsable affecté dans ce périmètre.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. RAPPORTS MUNICIPAUX -> INSULAIRES */}
      {subTab === 'reports' && (
        <div className="space-y-6">
          {scope?.permissions?.can_submit_reports && offices.length > 0 && (
            <form
              onSubmit={handleSubmitReport}
              className="jm-apple-card p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display font-bold flex items-center gap-2 text-sm" style={{ color: 'var(--jm-text)' }}>
                    <Send className="w-4 h-4" style={{ color: 'var(--jm-accent)' }} />
                    Transmettre un rapport de suivi
                  </h4>
                  <p className="text-xs jm-apple-muted mt-0.5">
                    Remontée structurée du bureau municipal vers le bureau insulaire et la coordination nationale.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={reportForm.office}
                  onChange={(e) => setReportForm((p) => ({ ...p, office: e.target.value }))}
                  className="jm-apple-input px-3.5 py-2.5 text-xs"
                >
                  {offices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Période (ex: Décembre 2026)"
                  value={reportForm.period_label}
                  onChange={(e) => setReportForm((p) => ({ ...p, period_label: e.target.value }))}
                  className="jm-apple-input px-3.5 py-2.5 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Titre du rapport *"
                  value={reportForm.title}
                  onChange={(e) => setReportForm((p) => ({ ...p, title: e.target.value }))}
                  className="jm-apple-input px-3.5 py-2.5 text-xs"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder="Synthèse des inscriptions, séances et suivi..."
                value={reportForm.summary}
                onChange={(e) => setReportForm((p) => ({ ...p, summary: e.target.value }))}
                className="w-full jm-apple-input px-3.5 py-2.5 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Difficultés rencontrées (facultatif)"
                  value={reportForm.challenges}
                  onChange={(e) => setReportForm((p) => ({ ...p, challenges: e.target.value }))}
                  className="jm-apple-input px-3.5 py-2.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Recommandations / besoins (facultatif)"
                  value={reportForm.recommendations}
                  onChange={(e) => setReportForm((p) => ({ ...p, recommendations: e.target.value }))}
                  className="jm-apple-input px-3.5 py-2.5 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReport}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--jm-accent)', color: 'var(--jm-accent-contrast)' }}
              >
                <FileText className="w-3.5 h-3.5" />
                {submittingReport ? 'Transmission...' : 'Transmettre le rapport'}
              </button>
            </form>
          )}

          <div className="space-y-3">
            {reports.map((rep) => (
              <div key={rep.id} className="jm-apple-card p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold" style={{ color: 'var(--jm-text)' }}>{rep.title}</span>
                    <span className="block text-[11px] jm-apple-muted mt-0.5">
                      {rep.office_name} • {rep.period_label} • Par {rep.submitted_by_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                        rep.status === 'ACKNOWLEDGED'
                          ? 'jm-apple-badge-verified'
                          : 'jm-apple-badge-pending'
                      }`}
                    >
                      {rep.status_display}
                    </span>
                    {(isNational || isIslandLevel) && rep.status !== 'ACKNOWLEDGED' && (
                      <button
                        type="button"
                        onClick={() => void handleAcknowledgeReport(rep.id)}
                        className="px-3.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                        style={{ backgroundColor: 'var(--jm-accent)', color: 'var(--jm-accent-contrast)' }}
                      >
                        Viser le rapport
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs leading-relaxed jm-apple-muted">{rep.summary}</p>
              </div>
            ))}
            {reports.length === 0 && (
              <div className="jm-apple-card p-8 text-center text-xs jm-apple-muted">
                Aucun rapport territorial enregistré pour le moment.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. DOSSIERS SANS VILLE D'ORIGINE VERIFIEE (ADMIN NATIONAL) */}
      {subTab === 'unassigned' && isNational && unassigned && (
        <div className="space-y-6">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900">
            <strong>Rattachement territorial progressif :</strong> aucune ville d&apos;origine n&apos;est attribuée automatiquement sans vérification. Assignez ici manuellement l&apos;origine réelle des anciens dossiers.
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="font-display font-bold text-[#12355B] text-sm">
              Élèves sans ville d&apos;origine vérifiée ({unassigned.students.length})
            </h4>
            <div className="space-y-2">
              {unassigned.students.map((stu) => {
                const key = `student-${stu.id}`;
                return (
                  <div
                    key={stu.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#12355B]">
                        {stu.full_name} ({stu.anonymous_code})
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Résidence déclarée : {stu.residence_city || '—'} ({stu.residence_island})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedCityByEntity[key] || (stu.origin_city_id ? String(stu.origin_city_id) : '')}
                        onChange={(e) =>
                          setSelectedCityByEntity((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                      >
                        <option value="">Choisir ville d&apos;origine...</option>
                        {cities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.island_code})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleAssignOrigin('student', stu.id)}
                        className="px-3 py-1.5 rounded-full bg-[#0E7C86] text-white font-bold"
                      >
                        Vérifier &amp; rattacher
                      </button>
                    </div>
                  </div>
                );
              })}
              {unassigned.students.length === 0 && (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Tous les élèves ont une ville d&apos;origine vérifiée.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="font-display font-bold text-[#12355B] text-sm">
              Mentors sans ville d&apos;origine vérifiée ({unassigned.mentors.length})
            </h4>
            <div className="space-y-2">
              {unassigned.mentors.map((men) => {
                const key = `mentor-${men.id}`;
                return (
                  <div
                    key={men.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#12355B]">
                        {men.full_name} ({men.email})
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Résidence déclarée : {men.residence_city || '—'} ({men.residence_island})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedCityByEntity[key] || (men.origin_city_id ? String(men.origin_city_id) : '')}
                        onChange={(e) =>
                          setSelectedCityByEntity((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs bg-white"
                      >
                        <option value="">Choisir ville d&apos;origine...</option>
                        {cities.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.island_code})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleAssignOrigin('mentor', men.id)}
                        className="px-3 py-1.5 rounded-full bg-[#0E7C86] text-white font-bold"
                      >
                        Vérifier &amp; rattacher
                      </button>
                    </div>
                  </div>
                );
              })}
              {unassigned.mentors.length === 0 && (
                <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Tous les mentors ont une ville d&apos;origine vérifiée.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CRÉATION BUREAU */}
      {showOfficeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateOffice}
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#12355B]">
                Créer un bureau territorial
              </h3>
              <button
                type="button"
                onClick={() => setShowOfficeModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#12355B] mb-1">Type de bureau</label>
                <select
                  value={officeForm.office_type}
                  disabled={!isNational}
                  onChange={(e) =>
                    setOfficeForm((p) => ({
                      ...p,
                      office_type: e.target.value as 'ISLAND' | 'MUNICIPAL',
                    }))
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="MUNICIPAL">Bureau municipal</option>
                  {isNational && <option value="ISLAND">Bureau insulaire</option>}
                </select>
              </div>

              {officeForm.office_type === 'ISLAND' ? (
                <div>
                  <label className="block font-semibold text-[#12355B] mb-1">Île</label>
                  <select
                    required
                    value={officeForm.island}
                    onChange={(e) => setOfficeForm((p) => ({ ...p, island: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  >
                    <option value="">Sélectionner...</option>
                    {islands.map((isl) => (
                      <option key={isl.id} value={isl.id}>
                        {isl.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-[#12355B] mb-1">Ville</label>
                  <select
                    required
                    value={officeForm.city}
                    onChange={(e) => setOfficeForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
                  >
                    <option value="">Sélectionner...</option>
                    {cities
                      .filter(
                        (c) =>
                          !c.has_municipal_office &&
                          (isNational || scope?.island_ids?.includes(c.island))
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.island_code})
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <input
                type="text"
                required
                placeholder="Nom du bureau (ex: Bureau municipal de Moroni) *"
                value={officeForm.name}
                onChange={(e) => setOfficeForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="E-mail de contact"
                  value={officeForm.email}
                  onChange={(e) => setOfficeForm((p) => ({ ...p, email: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Téléphone"
                  value={officeForm.phone}
                  onChange={(e) => setOfficeForm((p) => ({ ...p, phone: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>
              <input
                type="text"
                placeholder="Adresse physique"
                value={officeForm.address}
                onChange={(e) => setOfficeForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowOfficeModal(false)}
                className="px-4 py-2 rounded-full bg-slate-100 text-xs font-bold text-[#12355B]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#0E7C86] text-white text-xs font-bold"
              >
                Créer le bureau
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL CRÉATION & AFFECTATION RESPONSABLE */}
      {showManagerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManager}
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-[#12355B]">
                Créer &amp; affecter un responsable de bureau
              </h3>
              <button
                type="button"
                onClick={() => setShowManagerModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <select
                required
                value={managerForm.office_id}
                onChange={(e) => setManagerForm((p) => ({ ...p, office_id: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-white"
              >
                <option value="">Choisir le bureau de rattachement...</option>
                {offices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.office_type_display})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Prénom *"
                  value={managerForm.first_name}
                  onChange={(e) => setManagerForm((p) => ({ ...p, first_name: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Nom *"
                  value={managerForm.last_name}
                  onChange={(e) => setManagerForm((p) => ({ ...p, last_name: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  required
                  placeholder="Adresse e-mail *"
                  value={managerForm.email}
                  onChange={(e) => setManagerForm((p) => ({ ...p, email: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Téléphone"
                  value={managerForm.phone}
                  onChange={(e) => setManagerForm((p) => ({ ...p, phone: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="password"
                  placeholder="Mot de passe initial (min. 6 car.)"
                  value={managerForm.password}
                  onChange={(e) => setManagerForm((p) => ({ ...p, password: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Fonction (ex: Chef de bureau)"
                  value={managerForm.title}
                  onChange={(e) => setManagerForm((p) => ({ ...p, title: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="font-bold text-[#12355B] block">Autorisations du responsable</span>
                {(
                  [
                    ['can_validate_registrations', 'Valider les inscriptions & origines'],
                    ['can_manage_municipal_offices', 'Gérer les bureaux municipaux (niveau île)'],
                    ['can_assign_mentors', 'Affecter des mentors aux élèves'],
                    ['can_authorize_cross_territory', 'Autoriser affectations intercommunales / interinsulaires'],
                    ['can_view_reports', 'Consulter les statistiques et rapports'],
                    ['can_submit_reports', 'Transmettre des rapports au bureau supérieur'],
                    ['can_manage_staff', 'Gérer les responsables subordonnés'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={managerForm[key]}
                      onChange={(e) =>
                        setManagerForm((p) => ({ ...p, [key]: e.target.checked }))
                      }
                      className="accent-[#0E7C86]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManagerModal(false)}
                className="px-4 py-2 rounded-full bg-slate-100 text-xs font-bold text-[#12355B]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#12355B] text-white text-xs font-bold"
              >
                Créer et affecter
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
