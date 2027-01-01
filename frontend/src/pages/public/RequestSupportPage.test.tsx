import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestSupportPage } from './RequestSupportPage';
import { ConfirmEmailPage } from '../auth/ConfirmEmailPage';
import { LoginPage } from '../auth/LoginPage';
import { apiClient } from '../../api/client';

const loginMock = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    login: loginMock,
  }),
}));

describe('RequestSupportPage — e-mail, activation 48h et mot de passe différé', () => {
  beforeEach(() => {
    loginMock.mockClear();
    vi.restoreAllMocks();
    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/pedagogy/subjects/') {
        return Promise.resolve({
          data: [
            { id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true },
            { id: 2, name: 'Français', category: 'Lettres', is_active: true },
          ],
        } as any);
      }
      if (url === '/territories/islands/') {
        return Promise.resolve({
          data: [{ id: 1, code: 'NGAZIDJA', name: 'Ngazidja (Grande Comore)', is_active: true }],
        } as any);
      }
      if (url === '/territories/cities/') {
        return Promise.resolve({
          data: [
            {
              id: 11,
              island: 1,
              island_code: 'NGAZIDJA',
              island_name: 'Ngazidja (Grande Comore)',
              name: 'Moroni',
              is_active: true,
            },
          ],
        } as any);
      }
      return Promise.resolve({ data: [] } as any);
    });
  });

  it("retire le mot de passe de l'étape 1, soumet sans mot de passe, affiche les spams et gère le renvoi d'activation (60s)", async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation((url: string) => {
      if (url === '/auth/check-email/') {
        return Promise.resolve({ data: { exists: false } } as any);
      }
      if (url === '/pedagogy/public-request/') {
        return Promise.resolve({
          data: {
            student: { id: 77, anonymous_code: 'ELV-77TEST' },
            support_request: { id: 88 },
            parent_email: 'fatima@test.km',
            requires_activation: true,
            activation_expiry_hours: 48,
          },
        } as any);
      }
      if (url === '/auth/resend-activation/') {
        return Promise.resolve({
          data: {
            detail: "Un nouvel e-mail d'activation vient d'être envoyé à fatima@test.km.",
            cooldown_seconds: 60,
          },
        } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    render(
      <MemoryRouter>
        <RequestSupportPage />
      </MemoryRouter>
    );

    expect(screen.queryByText(/À définir/i)).not.toBeInTheDocument();
    expect(screen.getByText('Étape 1 sur 4')).toBeInTheDocument();
    // Aucun champ mot de passe à l'étape 1
    expect(screen.queryByLabelText(/Mot de passe/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Envoyer la demande de soutien gratuit/i })).not.toBeInTheDocument();

    // Tenter Suivant sans remplir l'étape 1 bloque et affiche les erreurs
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));
    expect(screen.getByText('Étape 1 sur 4')).toBeInTheDocument();
    expect(
      screen.getByText(/Veuillez indiquer le nom et prénom du parent ou responsable\./i)
    ).toBeInTheDocument();

    // Remplir étape 1 sans mot de passe -> passer à l'étape 2
    await user.type(screen.getByLabelText(/Nom et prénom \*/i), 'Fatima Mohamed');
    await user.type(screen.getByLabelText(/Téléphone ou WhatsApp \*/i), '+269 321 00 00');
    await user.type(screen.getByLabelText(/Adresse e-mail \*/i), 'fatima@test.km');
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));

    expect(await screen.findByText('Étape 2 sur 4')).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith('/auth/check-email/', { email: 'fatima@test.km' });
    expect(screen.queryByText('À valider')).not.toBeInTheDocument();

    // Étape 2 invalide -> reste à l'étape 2
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));
    expect(screen.getByText('Étape 2 sur 4')).toBeInTheDocument();
    expect(screen.getByText(/Veuillez indiquer le prénom de l'élève\./i)).toBeInTheDocument();

    // Remplir étape 2 -> étape 3
    await user.type(screen.getByLabelText(/Prénom de l’élève \*/i), 'Nassim');
    await user.type(screen.getByLabelText(/Nom de famille de l’élève \*/i), 'Mohamed');
    await user.type(screen.getByLabelText(/Classe \*/i), '3ème');
    await user.type(screen.getByLabelText(/Localité \(ville ou village actuel\) \*/i), 'Moroni');
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));

    expect(await screen.findByText('Étape 3 sur 4')).toBeInTheDocument();

    // Précédent revient bien à l'étape 2, puis Suivant retourne à l'étape 3
    await user.click(screen.getByRole('button', { name: /Précédent/i }));
    expect(await screen.findByText('Étape 2 sur 4')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));
    expect(await screen.findByText('Étape 3 sur 4')).toBeInTheDocument();

    // Remplir étape 3 -> étape 4
    await user.click(screen.getByRole('button', { name: 'Mathématiques' }));
    await user.type(
      screen.getByLabelText(/Difficultés ou besoins constatés/i),
      'Difficultés en algèbre et besoin de méthodologie pour le brevet.'
    );
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));

    expect(await screen.findByText('Étape 4 sur 4')).toBeInTheDocument();
    expect(screen.getByText('Récapitulatif de la demande')).toBeInTheDocument();

    // Cocher le consentement et envoyer
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: /Envoyer la demande de soutien gratuit/i }));

    await waitFor(() => {
      expect(screen.getByText('Demande enregistrée !')).toBeInTheDocument();
    });
    expect(screen.getByText('ELV-77TEST')).toBeInTheDocument();
    expect(screen.getByText(/Courrier indésirable \/ Spams/i)).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();

    // Renvoyer l'e-mail d'activation -> appel endpoint + cooldown 60s
    const resendBtn = screen.getByRole('button', { name: /Renvoyer l'e-mail d'activation/i });
    await user.click(resendBtn);

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/auth/resend-activation/',
        expect.objectContaining({ email: 'fatima@test.km' })
      );
    });
    expect(
      await screen.findByText(/Un nouvel e-mail d'activation vient d'être envoyé/i)
    ).toBeInTheDocument();
    const cooldownBtn = screen.getByRole('button', { name: /Renvoyer l'e-mail d'activation \(\d+s\)/i });
    expect(cooldownBtn).toBeDisabled();
  });

  it("détecte un e-mail déjà existant à l'étape 1, affiche Se connecter avec pré-remplissage et redirige vers le formulaire après connexion", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockImplementation((url: string) => {
      if (url === '/auth/check-email/') {
        return Promise.resolve({ data: { exists: true } } as any);
      }
      if (url === '/auth/login/') {
        return Promise.resolve({
          data: {
            access: 'tok',
            refresh: 'ref',
            user: { id: 9, email: 'mounira@test.km', role: 'PARENT', first_name: 'Mounira', last_name: 'Said' },
          },
        } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    render(
      <MemoryRouter initialEntries={['/demande-soutien']}>
        <Routes>
          <Route path="/demande-soutien" element={<RequestSupportPage />} />
          <Route path="/login" element={<LoginPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/Nom et prénom \*/i), 'Mounira Said');
    await user.type(screen.getByLabelText(/Téléphone ou WhatsApp \*/i), '+269 321 00 00');
    await user.type(screen.getByLabelText(/Adresse e-mail \*/i), 'mounira@test.km');
    await user.click(screen.getByRole('button', { name: /^Suivant$/i }));

    // Reste à l'étape 1 et affiche le bandeau inline
    const banner = await screen.findByTestId('existing-email-banner');
    expect(banner).toBeInTheDocument();
    expect(screen.getByText('Étape 1 sur 4')).toBeInTheDocument();

    const loginLink = screen.getByRole('link', { name: /Se connecter/i });
    expect(loginLink).toHaveAttribute(
      'href',
      '/login?email=mounira%40test.km&redirect=%2Fdemande-soutien'
    );

    // Clic sur Se connecter -> e-mail pré-rempli sur LoginPage et redirection après connexion
    await user.click(loginLink);
    const emailInput = await screen.findByLabelText(/Adresse e-mail/i);
    expect(emailInput).toHaveValue('mounira@test.km');

    await user.type(screen.getByLabelText(/^Mot de passe/i), 'Secret123');
    await user.click(screen.getByRole('button', { name: /Se connecter/i }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Demande de soutien scolaire')).toBeInTheDocument();
  });

  it("permet au parent de définir son mot de passe lors du clic sur le lien d'activation", async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation((url: string, body: any) => {
      if (url === '/auth/confirm-email/' && !body?.password) {
        return Promise.resolve({
          data: {
            requires_password_setup: true,
            email: 'fatima@test.km',
            first_name: 'Fatima',
          },
        } as any);
      }
      if (url === '/auth/confirm-email/' && body?.password) {
        return Promise.resolve({
          data: {
            detail: 'Compte activé et mot de passe enregistré avec succès !',
            access: 'tok-act',
            refresh: 'ref-act',
            user: {
              id: 22,
              email: 'fatima@test.km',
              role: 'PARENT',
              email_verified: true,
            },
          },
        } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    render(
      <MemoryRouter initialEntries={['/confirmer-inscription?token=signed-token-48h']}>
        <Routes>
          <Route path="/confirmer-inscription" element={<ConfirmEmailPage />} />
          <Route path="/dashboard" element={<div>Espace Famille</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Activez votre espace famille/i)).toBeInTheDocument();
    expect(screen.getByText('fatima@test.km')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Mot de passe \(6 caractères minimum\)/i), 'MonPass2026');
    await user.type(screen.getByLabelText(/Confirmer le mot de passe/i), 'MonPass2026');
    await user.click(
      screen.getByRole('button', { name: /Activer mon compte et définir mon mot de passe/i })
    );

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/auth/confirm-email/',
        expect.objectContaining({
          token: 'signed-token-48h',
          password: 'MonPass2026',
          confirm_password: 'MonPass2026',
        })
      );
    });

    expect(await screen.findByText(/Compte activé !/i)).toBeInTheDocument();
    expect(loginMock).toHaveBeenCalledTimes(1);
  });
});
