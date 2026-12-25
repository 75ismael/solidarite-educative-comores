import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { PublishMissionPage } from './PublishMissionPage';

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

describe('PublishMissionPage', () => {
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

  it("met à jour l'aperçu en direct, déplie les détails complémentaires et publie la mission", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
    } as any);
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { id: 77 },
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/publier-mission']}>
          <Routes>
            <Route path="/publier-mission" element={<PublishMissionPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await user.type(
      screen.getByLabelText(/Nom de l’organisation \/ établissement \*/i),
      'Collège Moroni Sud'
    );
    await user.type(
      screen.getByLabelText(/Adresse e-mail de contact \*/i),
      'direction@moroni.km'
    );
    await user.type(
      screen.getByLabelText(/Titre de la mission \*/i),
      'Tutorat Maths Brevet'
    );
    await user.type(screen.getByLabelText(/Ville \/ Localité \*/i), 'Moroni');
    await user.type(
      screen.getByLabelText(/Résumé de la mission \*/i),
      'Accompagnement hebdomadaire pour élèves de 3ème en difficulté.'
    );

    // L'aperçu en direct affiche le titre saisi
    expect(await screen.findByText('Tutorat Maths Brevet')).toBeInTheDocument();

    // Déplier les détails complémentaires
    await user.click(
      screen.getByRole('button', { name: /Détails complémentaires pour les mentors/i })
    );
    expect(screen.getByLabelText(/Pré-requis pour le bénévole/i)).toBeInTheDocument();

    // Accepter la charte et publier
    await user.click(
      screen.getByLabelText(/J’accepte la charte de publication et de protection des mineurs/i)
    );
    await user.click(screen.getByRole('button', { name: /Publier la mission gratuitement/i }));

    expect(await screen.findByText(/Mission publiée !/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith(
      '/volunteering/missions/',
      expect.objectContaining({
        organization_name: 'Collège Moroni Sud',
        contact_email: 'direction@moroni.km',
        title: 'Tutorat Maths Brevet',
        city: 'Moroni',
      })
    );
    expect(screen.getByRole('link', { name: /Voir la fiche/i })).toHaveAttribute(
      'href',
      '/missions/77'
    );
  }, 15000);

  it('affiche une erreur si la date de fin précède la date de début', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/publier-mission']}>
          <Routes>
            <Route path="/publier-mission" element={<PublishMissionPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await user.type(
      screen.getByLabelText(/Nom de l’organisation \/ établissement \*/i),
      'Lycée Test'
    );
    await user.type(
      screen.getByLabelText(/Adresse e-mail de contact \*/i),
      'test@lycee.km'
    );
    await user.type(
      screen.getByLabelText(/Titre de la mission \*/i),
      'Soutien Physique Terminale'
    );
    await user.type(screen.getByLabelText(/Ville \/ Localité \*/i), 'Mutsamudu');
    await user.type(
      screen.getByLabelText(/Résumé de la mission \*/i),
      'Accompagnement scientifique 2h par semaine avant le baccalauréat.'
    );

    await user.type(screen.getByLabelText(/Début souhaité/i), '2026-11-20');
    await user.type(screen.getByLabelText(/Fin prévue/i), '2026-11-10');
    await user.click(
      screen.getByLabelText(/J’accepte la charte de publication et de protection des mineurs/i)
    );
    await user.click(screen.getByRole('button', { name: /Publier la mission gratuitement/i }));

    expect(
      await screen.findByText(/La date de fin ne peut pas précéder la date de début/i)
    ).toBeInTheDocument();
  }, 15000);

  it("affiche le message de modération lorsqu'une mission publique est enregistrée au statut PENDING", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
    } as any);
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { id: 88, status: 'PENDING' },
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/publier-mission']}>
          <Routes>
            <Route path="/publier-mission" element={<PublishMissionPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await user.type(
      screen.getByLabelText(/Nom de l’organisation \/ établissement \*/i),
      'Association Espoir'
    );
    await user.type(
      screen.getByLabelText(/Adresse e-mail de contact \*/i),
      'contact@espoir.km'
    );
    await user.type(
      screen.getByLabelText(/Titre de la mission \*/i),
      'Aide aux devoirs Fomboni'
    );
    await user.type(screen.getByLabelText(/Ville \/ Localité \*/i), 'Fomboni');
    await user.type(
      screen.getByLabelText(/Résumé de la mission \*/i),
      'Accompagnement hebdomadaire pour collégiens de Mohéli.'
    );
    await user.click(
      screen.getByLabelText(/J’accepte la charte de publication et de protection des mineurs/i)
    );
    await user.click(screen.getByRole('button', { name: /Publier la mission gratuitement/i }));

    expect(await screen.findByText(/Mission enregistrée !/i)).toBeInTheDocument();
    expect(screen.getByText(/validation \(sous 24h\)/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Voir la fiche/i })).not.toBeInTheDocument();
  }, 15000);
});
