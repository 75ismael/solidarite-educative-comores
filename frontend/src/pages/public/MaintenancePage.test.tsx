import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { Layout } from '../../components/Layout';
import { MaintenancePage } from './MaintenancePage';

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

describe('MaintenancePage sans navbar ni footer', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    Object.defineProperty(window, 'localStorage', {
      value: storage,
      configurable: true,
    });
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      status: 200,
      data: {
        maintenance_mode: true,
        maintenance_message: 'Mise à jour serveur en cours.',
        estimated_duration: '15 minutes',
      },
    } as any);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("n'affiche ni la barre de navigation ni le pied de page sur /maintenance", async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/maintenance']}>
          <Routes>
            <Route path="/maintenance" element={<MaintenancePage />} />
            <Route path="/" element={<Layout />}>
              <Route index element={<div>Accueil</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Plateforme temporairement en maintenance/i)).toBeInTheDocument();
    expect(await screen.findByText(/Mise à jour serveur en cours\./i)).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Engrenages en rotation/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Vérification automatique dans/i)).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });
});
