import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AnnouncementPopup } from './AnnouncementPopup';
import { apiClient } from '../api/client';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    isAuthenticated: false,
    isLoading: false,
  }),
}));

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

describe('AnnouncementPopup', () => {
  beforeEach(() => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', session);
    Object.defineProperty(window, 'localStorage', { value: local, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: session, configurable: true });
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("affiche le pop-up actif depuis l'API, gère Escape et persiste once avec id + updated_at", async () => {
    const popupV1 = {
      id: 10,
      title: 'Campagne de rentrée',
      message: 'Inscrivez vos enfants dès maintenant.',
      cta_label: 'Inscrire un élève',
      cta_url: '/demande-soutien',
      is_active: true,
      start_at: null,
      end_at: null,
      target_audience: 'all',
      frequency: 'once',
      priority: 10,
      updated_at: '2026-12-25T10:00:00Z',
    };

    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [popupV1] } as any);

    const { unmount } = render(
      <MemoryRouter>
        <AnnouncementPopup />
      </MemoryRouter>
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Campagne de rentrée')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Inscrire un élève/i })).toHaveAttribute('href', '/demande-soutien');

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(window.localStorage.getItem('jm_popup_dismissed_10_2026-12-25T10:00:00Z')).toBe('1');
    unmount();

    // Même updated_at -> reste masqué
    const { unmount: unmount2 } = render(
      <MemoryRouter>
        <AnnouncementPopup />
      </MemoryRouter>
    );
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount2();

    // updated_at modifié dans Django Admin -> réapparaît automatiquement
    getSpy.mockResolvedValueOnce({
      data: [{ ...popupV1, title: 'Campagne prolongée', updated_at: '2026-12-26T08:00:00Z' }],
    } as any);

    render(
      <MemoryRouter>
        <AnnouncementPopup />
      </MemoryRouter>
    );
    expect(await screen.findByText('Campagne prolongée')).toBeInTheDocument();
  });

  it('utilise sessionStorage pour frequency=session et ne bloque pas si l API échoue', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockRejectedValueOnce(new Error('API down'));

    const { unmount } = render(
      <MemoryRouter>
        <AnnouncementPopup />
      </MemoryRouter>
    );
    await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    getSpy.mockResolvedValueOnce({
      data: [
        {
          id: 22,
          title: 'Annonce session',
          message: 'Message temporaire',
          cta_label: '',
          cta_url: '',
          is_active: true,
          start_at: null,
          end_at: null,
          target_audience: 'all',
          frequency: 'session',
          priority: 1,
          updated_at: '2026-12-25T12:00:00Z',
        },
      ],
    } as any);

    render(
      <MemoryRouter>
        <AnnouncementPopup />
      </MemoryRouter>
    );

    expect(await screen.findByText('Annonce session')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Fermer$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(window.sessionStorage.getItem('jm_popup_dismissed_22_2026-12-25T12:00:00Z')).toBe('1');
  });
});
