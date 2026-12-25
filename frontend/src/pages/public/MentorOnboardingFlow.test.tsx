import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { ApplyVolunteerPage } from './ApplyVolunteerPage';
import { ConfirmEmailPage } from '../auth/ConfirmEmailPage';
import { PublicMissionsPage } from './PublicMissionsPage';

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

describe('Parcours Mentor : inscription simplifiée, vérification e-mail et candidature directe', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
    vi.stubGlobal('scrollTo', vi.fn());
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("n'affiche que Nom, Prénom, E-mail et Mot de passe à l'inscription mentor et demande la vérification e-mail", async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        requires_email_confirmation: true,
        user: {
          id: 10,
          email: 'amina@mentor.km',
          first_name: 'Amina',
          last_name: 'Ali',
          role: 'VOLUNTEER',
          email_verified: false,
          mentor_profile_completed: false,
        },
      },
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/devenir-benevole']}>
          <Routes>
            <Route path="/devenir-benevole" element={<ApplyVolunteerPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByLabelText(/^Nom \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Prénom \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Adresse e-mail \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Mot de passe/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Téléphone/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Nom \*/i), 'Ali');
    await user.type(screen.getByLabelText(/^Prénom \*/i), 'Amina');
    await user.type(screen.getByLabelText(/^Adresse e-mail \*/i), 'amina@mentor.km');
    await user.type(screen.getByLabelText(/^Mot de passe/i), 'secret123');
    await user.click(screen.getByRole('button', { name: /Créer mon compte mentor/i }));

    expect(await screen.findByText(/Vérifiez votre boîte e-mail/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith(
      '/auth/register/',
      expect.objectContaining({
        first_name: 'Amina',
        last_name: 'Ali',
        email: 'amina@mentor.km',
        password: 'secret123',
        role: 'VOLUNTEER',
      })
    );
  });

  it("redirige un mentor nouvellement vérifié vers la page de configuration du profil", async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        access: 'tok-access',
        refresh: 'tok-refresh',
        detail: 'Adresse e-mail confirmée avec succès !',
        user: {
          id: 11,
          username: 'salim',
          email: 'salim@mentor.km',
          first_name: 'Salim',
          last_name: 'Msa',
          role: 'VOLUNTEER',
          island: 'NGAZIDJA',
          island_display: 'Grande Comore',
          email_verified: true,
          is_verified: false,
          safeguarding_signed: false,
          mentor_profile_completed: false,
        },
      },
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/confirmer-inscription?token=abc-123']}>
          <Routes>
            <Route path="/confirmer-inscription" element={<ConfirmEmailPage />} />
            <Route path="/configurer-profil" element={<div>Configuration Profil Mentor</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(
      await screen.findByRole('link', { name: /Configurer mon profil mentor/i })
    ).toHaveAttribute('href', '/configurer-profil');
  });

  it('permet à un mentor avec profil complet de postuler directement avec confirmation et redirige sinon vers inscription', async () => {
    const user = userEvent.setup();

    const missionPayload = [
      {
        id: 42,
        title: 'Tutorat Français Moroni',
        subject: 1,
        subject_name: 'Français',
        school_level: 'Collège',
        island: 'Grande Comore (Ngazidja)',
        city: 'Moroni',
        format: 'REMOTE',
        format_display: 'À distance',
        description: 'Aide à la rédaction.',
        expected_commitment: '2h par semaine',
        status: 'OPEN',
        status_display: 'Mission ouverte',
        created_at: '2026-10-20',
        applications_count: 1,
      },
    ];

    // 1) Non inscrit -> redirigé vers /devenir-benevole?mission=42
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/pedagogy/subjects/') return { data: [] } as any;
      if (url === '/volunteering/missions/') return { data: missionPayload } as any;
      throw new Error(`Unexpected GET ${url}`);
    });

    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/missions']}>
          <Routes>
            <Route path="/missions" element={<PublicMissionsPage />} />
            <Route path="/devenir-benevole" element={<div>Page Inscription Mentor</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    const applyBtnsGuest = await screen.findAllByRole('button', { name: /^Candidater$/i });
    await user.click(applyBtnsGuest[0]);
    expect(await screen.findByText('Page Inscription Mentor')).toBeInTheDocument();
    unmount();

    // 2) Mentor connecté avec profil configuré -> modale de confirmation -> candidature directe
    const completedUser = {
      id: 12,
      username: 'mentor_ok',
      email: 'ok@mentor.km',
      first_name: 'Nadia',
      last_name: 'Said',
      role: 'VOLUNTEER',
      role_display: 'Bénévole',
      island: 'NGAZIDJA',
      island_display: 'Grande Comore',
      email_verified: true,
      is_verified: true,
      safeguarding_signed: true,
      mentor_profile_completed: true,
      date_joined: '2026-10-01',
    };
    localStorage.setItem('access_token', 'valid-token');
    localStorage.setItem('user_data', JSON.stringify(completedUser));

    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me/') return { data: completedUser } as any;
      if (url === '/pedagogy/subjects/') return { data: [] } as any;
      if (url === '/volunteering/missions/') return { data: missionPayload } as any;
      if (url === '/volunteering/applications/') return { data: [] } as any;
      throw new Error(`Unexpected GET ${url}`);
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        id: 99,
        mission: 42,
        status: 'PENDING',
        status_display: "En cours d'examen",
      },
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/missions']}>
          <Routes>
            <Route path="/missions" element={<PublicMissionsPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    const applyBtnsMentor = await screen.findAllByRole('button', { name: /^Candidater$/i });
    await user.click(applyBtnsMentor[0]);

    expect(await screen.findByText(/Confirmer votre candidature/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Confirmer et postuler/i }));

    expect(await screen.findByText(/Candidature confirmée !/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith(
      '/volunteering/applications/',
      expect.objectContaining({ mission: 42 })
    );
    expect(screen.queryByText(/Je suis étudiant et je réalise du tutorat en collège/i)).not.toBeInTheDocument();
  });
});
