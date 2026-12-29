import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { TerritoriesAdminTab } from './TerritoriesAdminTab';
import { apiClient } from '../../../api/client';

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      email: 'admin@benevolat.km',
      role: 'ADMIN',
      role_display: 'Administrateur national',
      territorial_scope: {
        level: 'NATIONAL',
        is_national: true,
        is_manager: true,
        island_ids: [],
        city_ids: [],
        office_ids: [],
        permissions: {
          can_validate_registrations: true,
          can_manage_municipal_offices: true,
          can_assign_mentors: true,
          can_authorize_cross_territory: true,
          can_view_reports: true,
          can_submit_reports: true,
          can_manage_staff: true,
        },
      },
    },
  }),
}));

describe('TerritoriesAdminTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('affiche les statistiques nationales, les filtres île/ville et le bouton origines à rattacher', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url.startsWith('/territories/dashboard/')) {
        return Promise.resolve({
          data: {
            scope: {
              level: 'NATIONAL',
              is_national: true,
              is_manager: true,
              island_ids: [],
              city_ids: [],
              office_ids: [],
              permissions: {
                can_validate_registrations: true,
                can_manage_municipal_offices: true,
                can_assign_mentors: true,
                can_authorize_cross_territory: true,
                can_view_reports: true,
                can_submit_reports: true,
                can_manage_staff: true,
              },
            },
            summary: {
              total_students: 12,
              registered_students: 12,
              validated_students: 10,
              pending_validation_students: 2,
              mentored_students: 8,
              students_without_mentor: 4,
              total_mentors: 7,
              verified_mentors: 6,
              available_mentors: 3,
              active_offices: 4,
              active_pairings: 8,
              cross_territory_pairings: 1,
              reports_total: 2,
              reports_pending_ack: 1,
              unassigned_students_count: 2,
              unassigned_mentors_count: 1,
            },
            sessions_stats: { total: 20, completed: 15, scheduled: 4, missed: 1 },
            students_by_island: [
              { island_id: 1, island_code: 'NGAZIDJA', island_name: 'Ngazidja (Grande Comore)', count: 7 },
              { island_id: 2, island_code: 'NDZUWANI', island_name: 'Ndzuwani (Anjouan)', count: 3 },
              { island_id: 3, island_code: 'MWALI', island_name: 'Mwali (Mohéli)', count: 2 },
            ],
            mentors_by_island: [
              { island_id: 1, island_code: 'NGAZIDJA', island_name: 'Ngazidja (Grande Comore)', count: 4 },
            ],
            cities_breakdown: [],
            offices_activity: [],
          },
        } as any);
      }
      if (url === '/territories/islands/') {
        return Promise.resolve({
          data: [{ id: 1, code: 'NGAZIDJA', name: 'Ngazidja (Grande Comore)', is_active: true }],
        } as any);
      }
      if (url === '/territories/cities/') {
        return Promise.resolve({
          data: [{ id: 1, island: 1, island_code: 'NGAZIDJA', island_name: 'Ngazidja (Grande Comore)', name: 'Moroni', is_active: true }],
        } as any);
      }
      if (url === '/territories/unassigned-origins/') {
        return Promise.resolve({ data: { students: [], mentors: [] } } as any);
      }
      return Promise.resolve({ data: [] } as any);
    });

    render(<TerritoriesAdminTab />);

    await waitFor(() => {
      expect(screen.getByText('Répartition par île (Élèves & Mentors)')).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Filtrer par île')).toBeInTheDocument();
    expect(screen.getByLabelText('Filtrer par ville')).toBeInTheDocument();
    expect(screen.getByText(/Origines à rattacher \(3\)/i)).toBeInTheDocument();
    expect(screen.getAllByText('Ngazidja (Grande Comore)').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('7 élève(s)')).toBeInTheDocument();
  });
});
