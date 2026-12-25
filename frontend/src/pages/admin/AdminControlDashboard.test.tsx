import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { AdminControlDashboard } from './AdminControlDashboard';

const mockStats = {
  cpu_percent: 24.5,
  cpu_count: 4,
  load_avg: [0.42, 0.35, 0.3],
  ram: { total: 4294967296, used: 2147483648, percent: 50 },
  disk: { total: 42949672960, used: 12884901888, percent: 30 },
  uptime_seconds: 90000,
  database: { ok: true, latency_ms: 1.4, engine: 'postgresql' },
  psutil_available: true,
  platform: {
    system: 'Linux',
    release: '6.8.0',
    hostname: 'vps-jementore',
    python_version: '3.11.9',
    runtime_mode: 'systemd',
  },
};

const mockServices = {
  available: true,
  runtime: 'systemd',
  services: [
    {
      name: 'benevolat',
      unit: 'benevolat.service',
      load_state: 'loaded',
      active_state: 'active',
      sub_state: 'running',
      description: 'Gunicorn JeMentore',
      main_pid: 1012,
      memory_bytes: 134217728,
    },
    {
      name: 'nginx',
      unit: 'nginx.service',
      load_state: 'loaded',
      active_state: 'active',
      sub_state: 'running',
      description: 'Nginx Reverse Proxy',
      main_pid: 842,
      memory_bytes: 33554432,
    },
  ],
};

const mockActivity = {
  users: {
    total: 42,
    active: 40,
    verified: 35,
    email_verified: 38,
    signups_7d: 5,
    active_7d: 18,
    by_role: [{ role: 'VOLUNTEER', label: 'Bénévole', count: 20 }],
    signups_by_day: [{ date: '2026-12-14', signups: 2 }],
  },
  pedagogy: {
    students_total: 15,
    requests_total: 18,
    requests_pending: 3,
    requests_matched: 12,
    objectives_total: 24,
    objectives_achieved: 10,
  },
  volunteering: {
    volunteers_total: 20,
    volunteers_verified: 16,
    volunteers_pending: 4,
    missions_total: 6,
    missions_open: 4,
    applications_pending: 2,
  },
  matching: {
    pairings_total: 12,
    pairings_active: 10,
    sessions_total: 50,
    sessions_completed: 44,
  },
  safeguarding: {
    alerts_unresolved: 1,
    reports_open: 0,
  },
  finance: {
    donations_received_eur: 1250,
    expenses_total_eur: 400,
    campaigns_active: 1,
  },
  cms: {
    pages_total: 4,
    articles_total: 3,
    articles_published: 3,
    metrics_total: 4,
    testimonials_total: 5,
    faq_total: 6,
    milestones_total: 4,
    partners_pending: 1,
    contacts_unaddressed: 2,
  },
  site_status: {
    maintenance_mode: false,
    maintenance_message: 'Maintenance en cours.',
    estimated_duration: '15 minutes',
    email_confirmation_expiry_hours: 24,
    otp_expiry_minutes: 10,
  },
  recent_audit_logs: [],
};

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
}

describe('AdminControlDashboard', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
    vi.restoreAllMocks();
    localStorage.setItem(
      'user_data',
      JSON.stringify({
        id: 1,
        username: 'admin',
        email: 'admin@jementore.fr',
        first_name: 'Ismael',
        last_name: 'Admin',
        role: 'ADMIN',
        role_display: 'Administrateur',
        island: 'NGAZIDJA',
        island_display: 'Grande Comore',
        is_verified: true,
        safeguarding_signed: true,
        date_joined: '2026-01-01T00:00:00Z',
        is_superuser: true,
      })
    );
    localStorage.setItem('access_token', 'fake-token');

    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/admin-dashboard/stats/')) return { data: mockStats } as any;
      if (url.startsWith('/admin-dashboard/services/')) return { data: mockServices } as any;
      if (url.startsWith('/admin-dashboard/activity/')) return { data: mockActivity } as any;
      if (url.startsWith('/auth/users/manage/')) {
        return {
          data: [
            {
              id: 2,
              username: 'vol1',
              email: 'benevole@jementore.fr',
              first_name: 'Fatima',
              last_name: 'Said',
              role: 'VOLUNTEER',
              role_display: 'Bénévole',
              phone: '',
              island: 'NGAZIDJA',
              island_display: 'Grande Comore',
              city: 'Moroni',
              email_verified: true,
              is_verified: true,
              is_active: true,
              safeguarding_signed: true,
              is_staff: false,
              is_superuser: false,
              date_joined: '2026-12-01T10:00:00Z',
              last_login: null,
              trusted_devices_count: 1,
            },
          ],
        } as any;
      }
      if (url.startsWith('/cms/articles/manage/')) {
        return {
          data: [
            {
              id: 10,
              title: 'Rentrée solidaire 2026',
              slug: 'rentree-2026',
              category: 'NEWS',
              category_display: 'Actualité du projet',
              excerpt: 'Résumé',
              content: 'Contenu',
              image_url: '',
              author_name: 'Équipe',
              is_published: true,
            },
          ],
        } as any;
      }
      return { data: [] } as any;
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('affiche la vue globale, les métriques serveur systemd, les utilisateurs et le CMS', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <AdminControlDashboard />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Pilotage Complet Plateforme/i)).toBeInTheDocument();
    expect(screen.getByText('v0.3.0')).toBeInTheDocument();
    expect(screen.getByText('Site EN LIGNE')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();

    // Onglet Serveur & Services
    await user.click(screen.getByRole('button', { name: /Serveur & Services/i }));
    expect(await screen.findByText('24.5%')).toBeInTheDocument();
    expect(screen.getByText('benevolat')).toBeInTheDocument();
    expect(screen.getByText('nginx')).toBeInTheDocument();
    expect(screen.getByText(/Informer les utilisateurs par e-mail/i)).toBeInTheDocument();

    // Onglet Utilisateurs & Rôles (tableau structuré avec lignes & colonnes)
    await user.click(screen.getByRole('button', { name: /Utilisateurs & Rôles/i }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Adresse e-mail/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /E-mail vérifié/i })).toBeInTheDocument();
    const userMatches = await screen.findAllByText('benevole@jementore.fr');
    expect(userMatches.length).toBeGreaterThan(0);

    // Onglet CMS & Contenu
    await user.click(screen.getByRole('button', { name: /CMS & Contenu/i }));
    await waitFor(() => {
      expect(screen.getByText('Rentrée solidaire 2026')).toBeInTheDocument();
    });
  });
});
