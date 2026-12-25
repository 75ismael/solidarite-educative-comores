import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { LoginPage } from './LoginPage';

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

function renderLoginPage(initialEntry = '/login') {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<div>Tableau de bord</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('LoginPage OTP & Connexion', () => {
  beforeEach(() => {
    const local = createMemoryStorage();
    const session = createMemoryStorage();
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', session);
    Object.defineProperty(window, 'localStorage', {
      value: local,
      configurable: true,
    });
    Object.defineProperty(window, 'sessionStorage', {
      value: session,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("affiche l'écran de validation OTP lorsque le serveur exige un code et finalise la connexion", async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/auth/login/') {
        return {
          data: {
            otp_required: true,
            otp_token: 'otp-token-123',
            email: 'mentor@jementore.fr',
            expires_minutes: 10,
            device_id: 'dev-abc-12345',
          },
        } as any;
      }
      if (url === '/auth/verify-otp/') {
        return {
          data: {
            access: 'access-jwt',
            refresh: 'refresh-jwt',
            user: {
              id: 1,
              username: 'mentor',
              email: 'mentor@jementore.fr',
              first_name: 'Amina',
              last_name: 'Said',
              role: 'VOLUNTEER',
              island: 'NGAZIDJA',
              city: 'Moroni',
              is_verified: true,
              safeguarding_signed: true,
            },
          },
        } as any;
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    renderLoginPage();

    await user.type(screen.getByLabelText('Adresse e-mail'), 'Mentor@JeMentore.fr');
    await user.type(screen.getByLabelText('Mot de passe'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Se connecter/i }));

    // L'étape OTP doit s'afficher sans avoir connecté l'utilisateur prématurément
    expect(await screen.findByText('Vérification de sécurité')).toBeInTheDocument();
    expect(screen.getByText(/Confirmer ce nouvel appareil/i)).toBeInTheDocument();
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(sessionStorage.getItem('access_token')).toBeNull();

    expect(postSpy).toHaveBeenCalledWith(
      '/auth/login/',
      expect.objectContaining({
        email: 'mentor@jementore.fr',
        password: 'secret123',
        remember_me: false,
      })
    );

    // Coller un code avec espaces doit nettoyer et conserver les 6 chiffres
    const otpInput = screen.getByLabelText('Code de vérification (6 chiffres)');
    await user.click(otpInput);
    await user.paste(' 482 910 ');
    expect(otpInput).toHaveValue('482910');

    await user.click(screen.getByRole('button', { name: /Valider et me connecter/i }));

    expect(await screen.findByText('Tableau de bord')).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledWith('/auth/verify-otp/', {
      otp_token: 'otp-token-123',
      code: '482910',
      device_id: 'dev-abc-12345',
      trust_device: true,
      remember_me: false,
    });
    expect(sessionStorage.getItem('access_token')).toBe('access-jwt');
    expect(sessionStorage.getItem('refresh_token')).toBe('refresh-jwt');
    expect(localStorage.getItem('access_token')).toBeNull();
  });

  it("affiche le message d'erreur si le code OTP est incorrect et permet le renvoi après expiration du délai", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/auth/login/') {
        return {
          data: {
            otp_required: true,
            otp_token: 'otp-token-1',
            email: 'user@jementore.fr',
            expires_minutes: 10,
            device_id: 'dev-1',
          },
        } as any;
      }
      if (url === '/auth/verify-otp/') {
        const err: any = new Error('Bad code');
        err.response = {
          status: 400,
          data: { detail: 'Code incorrect. Il vous reste 4 tentative(s).' },
        };
        throw err;
      }
      if (url === '/auth/resend-otp/') {
        return {
          data: {
            otp_token: 'otp-token-2',
            expires_minutes: 10,
            detail: 'Un nouveau code vient d’être envoyé à user@jementore.fr (valable 10 min).',
          },
        } as any;
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    renderLoginPage();

    await user.type(screen.getByLabelText('Adresse e-mail'), 'user@jementore.fr');
    await user.type(screen.getByLabelText('Mot de passe'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Se connecter/i }));

    expect(await screen.findByLabelText('Code de vérification (6 chiffres)')).toBeInTheDocument();

    // Saisir un mauvais code
    await user.type(screen.getByLabelText('Code de vérification (6 chiffres)'), '111111');
    await user.click(screen.getByRole('button', { name: /Valider et me connecter/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Code incorrect. Il vous reste 4 tentative(s).'
    );

    // Cooldown actif puis expiré après 30 secondes
    const resendBtn = screen.getByRole('button', { name: /Renvoyer le code/i });
    expect(resendBtn).toBeDisabled();

    await act(async () => {
      vi.advanceTimersByTime(30_000);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Renvoyer le code$/i })).toBeEnabled();
    });

    await user.click(screen.getByRole('button', { name: /^Renvoyer le code$/i }));

    expect(postSpy).toHaveBeenCalledWith('/auth/resend-otp/', {
      otp_token: 'otp-token-1',
      device_id: 'dev-1',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Un nouveau code vient d’être envoyé à user@jementore.fr'
    );
  });

  it("permet de revenir à la saisie d'e-mail depuis l'écran OTP et de renvoyer l'e-mail de confirmation si non vérifié", async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async (url) => {
      if (url === '/auth/login/') {
        const err: any = new Error('Email not verified');
        err.response = {
          status: 403,
          data: {
            code: 'EMAIL_NOT_VERIFIED',
            email: 'new@jementore.fr',
            detail: "Votre adresse e-mail n'a pas encore été confirmée.",
          },
        };
        throw err;
      }
      if (url === '/auth/resend-confirmation/') {
        return {
          data: { detail: 'Lien de confirmation renvoyé.' },
        } as any;
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    renderLoginPage();

    await user.type(screen.getByLabelText('Adresse e-mail'), 'new@jementore.fr');
    await user.type(screen.getByLabelText('Mot de passe'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Se connecter/i }));

    const resendConfirmBtn = await screen.findByRole('button', {
      name: /Renvoyer l'e-mail de confirmation/i,
    });
    await user.click(resendConfirmBtn);

    expect(postSpy).toHaveBeenCalledWith(
      '/auth/resend-confirmation/',
      expect.objectContaining({ email: 'new@jementore.fr' })
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Lien de confirmation renvoyé.');
  });

  it('connecte directement un appareil déjà de confiance sans demander de code OTP et respecte remember_me', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        access: 'direct-access',
        refresh: 'direct-refresh',
        remember_me: true,
        user: {
          id: 2,
          username: 'coord',
          email: 'coord@jementore.fr',
          first_name: 'Ali',
          last_name: 'M.',
          role: 'COORDINATOR',
          island: 'NGAZIDJA',
          city: 'Moroni',
          is_verified: true,
          safeguarding_signed: true,
        },
      },
    } as any);

    renderLoginPage();

    await user.type(screen.getByLabelText('Adresse e-mail'), 'coord@jementore.fr');
    await user.type(screen.getByLabelText('Mot de passe'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Se connecter/i }));

    expect(await screen.findByText('Tableau de bord')).toBeInTheDocument();
    expect(localStorage.getItem('access_token')).toBe('direct-access');
  });
});
