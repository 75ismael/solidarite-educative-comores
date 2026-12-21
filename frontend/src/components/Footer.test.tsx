import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { Footer } from './Footer';
import { ScrollManager } from './ScrollManager';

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

describe('Footer', () => {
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
    vi.unstubAllGlobals();
  });

  it('affiche les sections institutionnelles, les liens clés et permet de remonter en haut', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} } as any);

    render(
      <AuthProvider>
        <MemoryRouter>
          <Footer />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.getByRole('navigation', { name: /Navigation association/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Agir avec JeMentore/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Éthique et transparence/i })).toBeInTheDocument();

    expect(screen.getByRole('link', { name: /Devenir mentor bénévole/i })).toHaveAttribute(
      'href',
      '/devenir-benevole'
    );
    expect(screen.getByRole('link', { name: /Signalement protection mineurs/i })).toHaveAttribute(
      'href',
      '/signalement-protection'
    );

    await user.click(screen.getByRole('button', { name: /Revenir en haut de la page/i }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('remet le défilement au tout début de la page lors du clic sur un lien du footer', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/']}>
          <ScrollManager />
          <Footer />
        </MemoryRouter>
      </AuthProvider>
    );

    vi.mocked(window.scrollTo).mockClear();

    await user.click(screen.getByRole('link', { name: /À propos & gouvernance/i }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });
});
