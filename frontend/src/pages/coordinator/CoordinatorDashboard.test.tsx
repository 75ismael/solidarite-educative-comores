import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CoordinatorDashboard } from './CoordinatorDashboard';
import { apiClient } from '../../api/client';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 10,
      email: 'coordination@jementore.fr',
      first_name: 'Salim',
      last_name: 'Ali',
      role: 'COORDINATOR',
      role_display: 'Coordinateur',
      territorial_scope: {
        level: 'NATIONAL',
        is_national: true,
        is_manager: true,
        island_ids: [],
        city_ids: [],
        office_ids: [],
        permissions: {
          can_validate_registrations: true,
          can_manage_municipal_offices: false,
          can_assign_mentors: true,
          can_authorize_cross_territory: true,
          can_view_reports: true,
          can_submit_reports: true,
          can_manage_staff: false,
        },
      },
    },
  }),
}));

describe('CoordinatorDashboard — tiroir latéral bénévole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/pedagogy/requests/') {
        return Promise.resolve({
          data: [
            {
              id: 50,
              student: 201,
              student_details: {
                id: 201,
                anonymous_code: 'ELV-201',
                first_name: 'Amina',
                last_name: 'Said',
                school_level: 'COLLEGE',
                school_level_display: 'Collège',
                grade: '3ème',
                island: 'NGAZIDJA',
                island_display: 'Grande Comore (Ngazidja)',
                city: 'Moroni',
                parent: 99,
                parental_consent_granted: true,
                consent_date: '2026-01-01',
                created_at: '2026-01-01',
              },
              requested_by: 99,
              subjects: [1],
              subjects_details: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
              difficulties_description: 'Besoin de soutien',
              pedagogical_goals: 'Réussir le brevet',
              format_preference: 'REMOTE',
              format_preference_display: 'Visio',
              availabilities: 'Samedi matin',
              urgency: 'HIGH',
              urgency_display: 'Urgent',
              status: 'PENDING',
              status_display: 'En attente',
              created_at: '2026-01-01',
              updated_at: '2026-01-01',
            },
          ],
        });
      }
      if (url === '/matching/pairings/') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/safeguarding/alerts/') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/volunteering/profiles/') {
        return Promise.resolve({
          data: [
            {
              id: 77,
              user: 301,
              user_details: {
                id: 301,
                username: 'nadia.soilihi',
                email: 'nadia@exemple.fr',
                first_name: 'Nadia',
                last_name: 'Soilihi',
                role: 'VOLUNTEER',
                role_display: 'Bénévole / Mentor',
                phone: '+269 333 11 22',
                island: 'NGAZIDJA',
                island_display: 'Grande Comore (Ngazidja)',
                city: 'Moroni',
                is_verified: true,
                safeguarding_signed: true,
                date_joined: '2026-01-01',
              },
              subjects: [1],
              subjects_details: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
              levels_can_teach: 'COLLEGE',
              levels_can_teach_display: 'Collège',
              languages: 'Français, Shicomori',
              profession_or_studies: 'Professeure de mathématiques',
              experience: '5 ans de soutien scolaire',
              availabilities: 'Mercredi & Samedi',
              hours_per_week: 2,
              verification_status: 'VERIFIED',
              verification_status_display: 'Vérifié',
              is_available_for_new_student: true,
              origin_city: null,
              origin_city_name: '',
              origin_verified: false,
              current_city: null,
              current_city_name: 'Moroni',
              created_at: '2026-01-01',
            },
          ],
        });
      }
      if (url === '/pedagogy/subjects/') {
        return Promise.resolve({
          data: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
        });
      }
      return Promise.resolve({ data: [] });
    });
  });

  it('ouvre et ferme le drawer sous la navbar avec la note origine non rattachée et les boutons du footer', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CoordinatorDashboard />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Tableau de bord opérationnel')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Vivier Bénévoles/i }));

    const volunteerCardBtn = await screen.findByRole('button', { name: /Nadia Soilihi/i });
    expect(volunteerCardBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(volunteerCardBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('id', 'volunteer-detail-drawer');
    const backdrop = screen.getByTestId('volunteer-drawer-backdrop');
    expect(backdrop.className).toContain('z-30');
    expect(backdrop.style.top).toBe('var(--navbar-height, 74px)');
    expect(backdrop.style.backgroundColor).toBe('rgba(15, 23, 42, 0.25)');

    expect(
      screen.getByText(/Profil vérifié avec ville d'origine non rattachée/i)
    ).toBeInTheDocument();

    const assignBtn = screen.getByRole('button', { name: /Attribuer un élève/i });
    expect(assignBtn).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /^Dossier$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Contacter le bureau/i })).toBeInTheDocument();

    // Fermeture via bouton
    await user.click(screen.getByRole('button', { name: 'Fermer la fiche bénévole' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Réouverture puis fermeture via clic extérieur
    await user.click(volunteerCardBtn);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByTestId('volunteer-drawer-backdrop'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Réouverture puis fermeture via touche Échap
    await user.click(volunteerCardBtn);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("supprime les 4 KPI redondants et affiche un tableau compact à 4 colonnes ouvrant le drawer élève complet au clic", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/pedagogy/requests/') {
        return Promise.resolve({
          data: [
            {
              id: 51,
              student: 202,
              student_details: {
                id: 202,
                anonymous_code: 'ELV-202',
                first_name: 'Karim',
                last_name: 'Moussa',
                school_level: 'COLLEGE',
                school_level_display: 'Collège',
                grade: '3e',
                island: 'NGAZIDJA',
                island_display: 'Grande Comore (Ngazidja)',
                city: 'Moroni',
                origin_city: null,
                origin_city_name: '',
                parent: 99,
                parental_consent_granted: true,
                consent_date: '2026-01-01',
                created_at: '2026-01-01',
              },
              requested_by: 99,
              created_by_name: 'coordinateur coordinateur',
              intake_channel: 'OFFICE',
              intake_channel_display: 'Guichet bureau',
              subjects: [1, 2, 3, 4],
              subjects_details: [
                { id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true },
                { id: 2, name: 'Français', category: 'Lettres', is_active: true },
                { id: 3, name: 'Anglais', category: 'Langues', is_active: true },
                { id: 4, name: 'Physique-Chimie', category: 'Sciences', is_active: true },
              ],
              difficulties_description: 'Consolidation',
              pedagogical_goals: 'Brevet',
              format_preference: 'REMOTE',
              format_preference_display: 'Visio',
              availabilities: 'Soir',
              urgency: 'MEDIUM',
              urgency_display: 'Normale',
              status: 'MATCHED',
              status_display: 'En binôme',
              created_at: '2026-01-01',
              updated_at: '2026-01-01',
            },
          ],
        });
      }
      if (url === '/matching/pairings/') {
        return Promise.resolve({
          data: [
            {
              id: 88,
              student: 202,
              volunteer: 301,
              volunteer_details: { id: 301, first_name: 'Nadia', last_name: 'Soilihi' },
              subject: 1,
              subject_details: { id: 1, name: 'Mathématiques' },
              status: 'ACTIVE',
              status_display: 'Actif',
              weekly_frequency: '1h30 / sem',
            },
          ],
        });
      }
      if (url === '/safeguarding/alerts/' || url === '/volunteering/profiles/') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/pedagogy/subjects/') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter>
        <CoordinatorDashboard />
      </MemoryRouter>
    );

    const table = await screen.findByRole('table');

    // Les 4 cartes KPI redondantes ont été retirées au profit des compteurs de la sidebar
    expect(screen.queryByText('Demandes totales')).not.toBeInTheDocument();
    expect(screen.queryByText('Bénévoles inscrits')).not.toBeInTheDocument();
    expect(screen.queryByText('Binômes actifs')).not.toBeInTheDocument();
    expect(screen.queryByText('Alertes opérationnelles')).not.toBeInTheDocument();
    expect(screen.queryByTestId('persistent-alert-banner')).not.toBeInTheDocument();

    // Tableau compact à 4 colonnes sans colonne Actions à droite ni débordement
    const headers = within(table).getAllByRole('columnheader');
    expect(headers).toHaveLength(4);
    expect(within(table).getByRole('columnheader', { name: 'Élève & Code' })).toBeInTheDocument();
    const levelHeader = within(table).getByRole('columnheader', { name: 'Niveau' });
    expect(levelHeader.className).toContain('whitespace-nowrap');
    expect(within(table).getByRole('columnheader', { name: 'Territoire' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Statut & Tuteur' })).toBeInTheDocument();

    expect(within(table).queryByRole('button', { name: /Échanges/i })).not.toBeInTheDocument();
    expect(within(table).queryByRole('button', { name: /Changer/i })).not.toBeInTheDocument();

    const levelBadge = within(table).getByText('3e — Collège');
    expect(levelBadge.className).toContain('whitespace-nowrap');

    expect(within(table).getByText('Origine : Non rattachée')).toBeInTheDocument();
    expect(within(table).getByText('À rattacher')).toBeInTheDocument();
    expect(within(table).getByText('Rés. : Moroni · Ngazidja')).toBeInTheDocument();
    expect(within(table).getByText('En binôme actif')).toBeInTheDocument();
    expect(within(table).getByText('Nadia Soilihi')).toBeInTheDocument();

    // Clic sur la ligne élève -> ouverture du drawer droit complet sous la navbar
    await user.click(within(table).getByRole('button', { name: /Karim Moussa/i }));

    const drawer = await screen.findByRole('dialog');
    expect(drawer).toHaveAttribute('id', 'student-request-drawer');
    const backdrop = screen.getByTestId('student-drawer-backdrop');
    expect(backdrop.style.top).toBe('var(--navbar-height, 74px)');

    // Toutes les matières, canal d'inscription dédupliqué, origine/résidence, tuteur & actions
    expect(within(drawer).getByText('Mathématiques')).toBeInTheDocument();
    expect(within(drawer).getByText('Français')).toBeInTheDocument();
    expect(within(drawer).getByText('Anglais')).toBeInTheDocument();
    expect(within(drawer).getByText('Physique-Chimie')).toBeInTheDocument();
    expect(within(drawer).getByText('Guichet bureau')).toBeInTheDocument();
    expect(within(drawer).getByText('coordinateur')).toBeInTheDocument();
    expect(screen.queryByText(/coordinateur coordinateur/i)).not.toBeInTheDocument();
    expect(within(drawer).getByText('Nadia Soilihi')).toBeInTheDocument();
    expect(within(drawer).getByText('1h30 / sem')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: /Échanges/i })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: /Changer/i })).toBeInTheDocument();

    await user.click(within(drawer).getByRole('button', { name: 'Fermer la fiche élève' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it("affiche un panneau d'alerte persistant avec Voir & traiter tant qu'une alerte est active et le masque à 0", async () => {
    const user = userEvent.setup();
    let alertsState = [
      {
        id: 91,
        alert_type: 'INACTIVITY',
        severity: 'HIGH',
        severity_display: 'Haute',
        title: 'Séance non planifiée depuis 10 jours (ELV-202)',
        description: 'Contacter le tuteur pour relancer le suivi.',
        is_resolved: false,
        created_at: '2026-01-05T10:00:00Z',
      },
    ];

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/safeguarding/alerts/') {
        return Promise.resolve({ data: alertsState });
      }
      return Promise.resolve({ data: [] });
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockImplementation((url: string) => {
      if (url === '/safeguarding/alerts/91/') {
        alertsState = [{ ...alertsState[0], is_resolved: true }];
        return Promise.resolve({ data: alertsState[0] } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    render(
      <MemoryRouter>
        <CoordinatorDashboard />
      </MemoryRouter>
    );

    const banner = await screen.findByTestId('persistent-alert-banner');
    expect(banner).toBeInTheDocument();
    expect(within(banner).getByText(/1 alerte de suivi à traiter/i)).toBeInTheDocument();
    expect(within(banner).getByText(/Séance non planifiée depuis 10 jours/i)).toBeInTheDocument();
    // Aucun bouton de fermeture/masquage sur le panneau persistant
    expect(within(banner).queryByRole('button', { name: /Fermer|Masquer/i })).not.toBeInTheDocument();

    // Clic sur "Voir & traiter" -> bascule vers l'onglet Alertes de suivi
    await user.click(within(banner).getByRole('button', { name: /Voir & traiter/i }));
    expect(await screen.findByText(/Alertes opérationnelles & Rappels \(1 actives\)/i)).toBeInTheDocument();

    // Résolution de l'alerte -> le compteur passe à 0 et le panneau disparaît automatiquement
    await user.click(screen.getByRole('button', { name: /Marquer comme résolue/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/safeguarding/alerts/91/', {
        is_resolved: true,
        resolution_notes: 'Traité et régularisé par la coordination.',
      });
    });
    await waitFor(() => {
      expect(screen.queryByTestId('persistent-alert-banner')).not.toBeInTheDocument();
    });
  });

  it("filtre les demandes par île, par ville en cascade et par recherche sur île ou ville", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/pedagogy/requests/') {
        return Promise.resolve({
          data: [
            {
              id: 61,
              student: 301,
              student_details: {
                id: 301,
                anonymous_code: 'ELV-301',
                first_name: 'Salma',
                last_name: 'Ali',
                school_level: 'COLLEGE',
                school_level_display: 'Collège',
                grade: '4e',
                island: 'NGAZIDJA',
                island_display: 'Grande Comore (Ngazidja)',
                city: 'Nkourani Sima',
                origin_city: null,
                origin_city_name: '',
                parent: 101,
                parental_consent_granted: true,
                consent_date: '2026-01-01',
                created_at: '2026-01-01',
              },
              requested_by: 101,
              subjects: [1],
              subjects_details: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
              difficulties_description: 'Soutien',
              pedagogical_goals: 'Progrès',
              format_preference: 'REMOTE',
              format_preference_display: 'Visio',
              availabilities: 'Samedi',
              urgency: 'LOW',
              urgency_display: 'Faible',
              status: 'PENDING',
              status_display: 'En attente',
              created_at: '2026-01-01',
              updated_at: '2026-01-01',
            },
            {
              id: 62,
              student: 302,
              student_details: {
                id: 302,
                anonymous_code: 'ELV-302',
                first_name: 'Bakar',
                last_name: 'Madi',
                school_level: 'LYCEE',
                school_level_display: 'Lycée',
                grade: 'Terminale',
                island: 'NDZUWANI',
                island_display: 'Anjouan (Ndzuwani)',
                city: 'Mutsamudu',
                origin_city: 12,
                origin_city_name: 'Mutsamudu',
                origin_island_code: 'NDZUWANI',
                origin_island_name: 'Anjouan (Ndzuwani)',
                parent: 102,
                parental_consent_granted: true,
                consent_date: '2026-01-01',
                created_at: '2026-01-01',
              },
              requested_by: 102,
              subjects: [1],
              subjects_details: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
              difficulties_description: 'Bac',
              pedagogical_goals: 'Mention',
              format_preference: 'REMOTE',
              format_preference_display: 'Visio',
              availabilities: 'Dimanche',
              urgency: 'EXAM',
              urgency_display: 'Examen',
              status: 'PENDING',
              status_display: 'En attente',
              created_at: '2026-01-01',
              updated_at: '2026-01-01',
            },
          ],
        });
      }
      if (url === '/territories/cities/') {
        return Promise.resolve({
          data: [
            { id: 11, island: 1, island_code: 'NGAZIDJA', island_name: 'Grande Comore (Ngazidja)', name: 'Moroni', is_active: true },
            { id: 12, island: 2, island_code: 'NDZUWANI', island_name: 'Anjouan (Ndzuwani)', name: 'Mutsamudu', is_active: true },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter>
        <CoordinatorDashboard />
      </MemoryRouter>
    );

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Rés. : Nkourani Sima · Ngazidja')).toBeInTheDocument();
    expect(within(table).getByText('Salma Ali')).toBeInTheDocument();
    expect(within(table).getByText('Bakar Madi')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Nom, prénom, code ELV, île, ville...');
    const islandSelect = screen.getByLabelText('Filtrer les élèves par île');
    const citySelect = screen.getByLabelText('Filtrer les élèves par ville');

    // Cascade île -> ville : sélectionner Ngazidja retire Mutsamudu des options de ville
    await user.selectOptions(islandSelect, 'NGAZIDJA');
    expect(within(citySelect).queryByRole('option', { name: 'Mutsamudu' })).not.toBeInTheDocument();
    expect(within(citySelect).getByRole('option', { name: 'Nkourani Sima' })).toBeInTheDocument();
    expect(within(table).getByText('Salma Ali')).toBeInTheDocument();
    expect(within(table).queryByText('Bakar Madi')).not.toBeInTheDocument();

    // Filtrage combiné par ville
    await user.selectOptions(citySelect, 'Nkourani Sima');
    expect(within(table).getByText('Salma Ali')).toBeInTheDocument();

    await user.selectOptions(citySelect, 'Moroni');
    expect(within(table).queryByText('Salma Ali')).not.toBeInTheDocument();

    // Réinitialisation et recherche par nom d'île puis par ville
    await user.click(screen.getByRole('button', { name: 'Réinitialiser les filtres' }));
    await user.type(searchInput, 'Ndzuwani');
    expect(within(table).getByText('Bakar Madi')).toBeInTheDocument();
    expect(within(table).queryByText('Salma Ali')).not.toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'Nkourani');
    expect(within(table).getByText('Salma Ali')).toBeInTheDocument();
    expect(within(table).queryByText('Bakar Madi')).not.toBeInTheDocument();
  });

  it("filtre le vivier par type de mentor et n'affiche l'attestation d'engagement que si le consentement est actif", async () => {
    const user = userEvent.setup();

    if (!window.URL.createObjectURL) {
      Object.defineProperty(window.URL, 'createObjectURL', {
        writable: true,
        value: vi.fn(() => 'blob:mock-pdf'),
      });
    }
    if (!window.URL.revokeObjectURL) {
      Object.defineProperty(window.URL, 'revokeObjectURL', {
        writable: true,
        value: vi.fn(),
      });
    }
    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/volunteering/profiles/') {
        return Promise.resolve({
          data: [
            {
              id: 77,
              user: 301,
              user_details: {
                id: 301,
                username: 'fatima.hassani',
                email: 'fatima@exemple.fr',
                first_name: 'Fatima',
                last_name: 'Hassani',
                role: 'VOLUNTEER',
                role_display: 'Bénévole',
                phone: '+269 332 00 11',
                island: 'NGAZIDJA',
                island_display: 'Grande Comore (Ngazidja)',
                city: 'Moroni',
                email_verified: true,
                is_verified: true,
                is_association_member: false,
                safeguarding_signed: true,
                mentor_profile_completed: true,
              },
              subjects: [1],
              subjects_details: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
              levels_can_teach: 'TOUS',
              levels_can_teach_display: 'Tous niveaux',
              languages: 'Français, Shicomori',
              profession_or_studies: 'Étudiante L3',
              experience: '',
              availabilities: 'Week-end',
              hours_per_week: 3,
              verification_status: 'VERIFIED',
              verification_status_display: 'Vérifié',
              is_available_for_new_student: true,
              mentor_type: 'etudiant',
              mentor_type_display: 'Étudiant·e',
              institution_name: 'Université des Comores',
              institution_type: 'UNIVERSITE',
              institution_verified: true,
              share_hours_with_institution: true,
              allow_bonus_attestation: true,
              origin_city: 11,
              origin_city_name: 'Moroni',
              origin_island_name: 'Grande Comore (Ngazidja)',
              origin_verified: true,
              created_at: '2026-01-01',
            },
            {
              id: 78,
              user: 302,
              user_details: {
                id: 302,
                username: 'karim.madi',
                email: 'karim@exemple.fr',
                first_name: 'Karim',
                last_name: 'Madi',
                role: 'VOLUNTEER',
                role_display: 'Bénévole',
                phone: '+269 333 11 22',
                island: 'NGAZIDJA',
                island_display: 'Grande Comore (Ngazidja)',
                city: 'Moroni',
                email_verified: true,
                is_verified: true,
                is_association_member: false,
                safeguarding_signed: true,
                mentor_profile_completed: true,
              },
              subjects: [1],
              subjects_details: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
              levels_can_teach: 'COLLEGE',
              levels_can_teach_display: 'Collège',
              languages: 'Français',
              profession_or_studies: 'Terminale S',
              experience: '',
              availabilities: 'Mercredi',
              hours_per_week: 2,
              verification_status: 'VERIFIED',
              verification_status_display: 'Vérifié',
              is_available_for_new_student: true,
              mentor_type: 'pair_eleve',
              mentor_type_display: 'Pair / Élève mentor',
              institution_name: 'Lycée de Moroni',
              institution_type: 'LYCEE',
              institution_verified: false,
              share_hours_with_institution: false,
              allow_bonus_attestation: false,
              origin_city: 11,
              origin_city_name: 'Moroni',
              origin_island_name: 'Grande Comore (Ngazidja)',
              origin_verified: true,
              created_at: '2026-01-01',
            },
          ],
        });
      }
      if (url === '/volunteering/profiles/77/institutional-statement/?export=pdf') {
        return Promise.resolve({
          data: new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }),
          headers: { 'content-disposition': 'attachment; filename="releve-engagement-JM.pdf"' },
        } as any);
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter>
        <CoordinatorDashboard />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole('button', { name: /Vivier bénévoles/i }));
    expect(await screen.findByText('Fatima Hassani')).toBeInTheDocument();
    expect(screen.getByText('Karim Madi')).toBeInTheDocument();

    // Filtrage par type de mentor
    const mentorTypeSelect = screen.getByLabelText(/Filtrer par type de mentor/i);
    await user.selectOptions(mentorTypeSelect, 'etudiant');
    expect(screen.getByText('Fatima Hassani')).toBeInTheDocument();
    expect(screen.queryByText('Karim Madi')).not.toBeInTheDocument();

    await user.selectOptions(mentorTypeSelect, 'pair_eleve');
    expect(screen.getByText('Karim Madi')).toBeInTheDocument();
    expect(screen.queryByText('Fatima Hassani')).not.toBeInTheDocument();

    // Consentement inactif sur Karim Madi -> bouton Attestation absent dans le tiroir
    await user.click(screen.getByRole('button', { name: /Karim Madi/i }));
    const karimDrawer = await screen.findByRole('dialog', { name: /Karim Madi/i });
    expect(within(karimDrawer).queryByRole('button', { name: /Attestation d'engagement/i })).not.toBeInTheDocument();
    await user.click(within(karimDrawer).getByRole('button', { name: 'Fermer la fiche bénévole' }));

    // Consentement actif sur Fatima Hassani -> bouton Attestation présent & téléchargement PDF
    await user.selectOptions(mentorTypeSelect, 'ALL');
    await user.click(screen.getByRole('button', { name: /Fatima Hassani/i }));
    const fatimaDrawer = await screen.findByRole('dialog', { name: /Fatima Hassani/i });
    expect(within(fatimaDrawer).getByText('Université des Comores')).toBeInTheDocument();
    const downloadBtn = within(fatimaDrawer).getByRole('button', { name: /Attestation d'engagement/i });
    await user.click(downloadBtn);

    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/volunteering/profiles/77/institutional-statement/?export=pdf',
        { responseType: 'blob' }
      );
    });
    anchorClickSpy.mockRestore();
  });
});
