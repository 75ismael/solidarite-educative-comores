import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ProfilePage } from './ProfilePage';
import { apiClient } from '../../api/client';

const mockUpdateUser = vi.fn();

const mockUser = {
  id: 5,
  username: 'aminata',
  email: 'aminata@old.km',
  first_name: 'Aminata',
  last_name: 'Said',
  role: 'VOLUNTEER',
  role_display: 'Bénévole',
  gender: 'FEMALE',
  gender_display: 'Femme',
  phone: '+269 331 00 11',
  island: 'NGAZIDJA',
  island_display: 'Grande Comore (Ngazidja)',
  city: 'Moroni',
  email_verified: true,
  is_verified: true,
  is_association_member: false,
  safeguarding_signed: true,
  mentor_profile_completed: true,
  avatar: null,
  avatar_url: '',
  avatar_display: '/images/avatar-female.svg',
  bio: '',
};

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    isAuthenticated: true,
    isLoading: false,
    updateUser: mockUpdateUser,
  }),
}));

describe('ProfilePage - Vérification modification e-mail et téléphone', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exige un code de vérification avant d'appliquer un nouveau numéro de téléphone ou e-mail", async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: mockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation((url: string) => {
      if (url === '/auth/contact-change/request/') {
        return Promise.resolve({
          data: {
            detail: 'Un code de vérification à 6 chiffres a été envoyé à aminata@old.km pour valider le numéro +269 339 99 88.',
            request: {
              id: 1,
              challenge_token: 'tok-phone-123',
              field: 'PHONE',
              new_value: '+269 339 99 88',
              expires_at: '2026-12-22T18:00:00Z',
            },
          },
        } as any);
      }
      if (url === '/auth/contact-change/confirm/') {
        return Promise.resolve({
          data: {
            detail: 'Votre numéro de téléphone a été vérifié et mis à jour (+269 339 99 88).',
            user: { ...mockUser, phone: '+269 339 99 88' },
          },
        } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Coordonnées vérifiées/i)).toBeInTheDocument();

    // Cliquer sur le bouton Modifier du bloc Téléphone / WhatsApp (2ème bouton Modifier)
    const editButtons = screen.getAllByRole('button', { name: /Modifier/i });
    await user.click(editButtons[1]);

    const phoneInput = screen.getByLabelText(/Nouveau numéro de téléphone/i);
    await user.clear(phoneInput);
    await user.type(phoneInput, '+269 339 99 88');

    await user.click(screen.getByRole('button', { name: /Envoyer le code de vérification/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/contact-change/request/', {
        field: 'PHONE',
        new_value: '+269 339 99 88',
      });
    });

    // Le numéro actuel affiché reste inchangé tant que le code n'est pas validé
    expect(screen.getByText('+269 331 00 11')).toBeInTheDocument();
    expect(screen.getByText(/En attente de validation/i)).toBeInTheDocument();

    // Saisie du code à 6 chiffres et validation
    await user.type(screen.getByLabelText(/Code de vérification téléphone/i), '482913');
    await user.click(screen.getByRole('button', { name: /Confirmer et appliquer/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/auth/contact-change/confirm/', {
        challenge_token: 'tok-phone-123',
        code: '482913',
      });
    });

    expect(mockUpdateUser).toHaveBeenCalledWith(
      expect.objectContaining({ phone: '+269 339 99 88' })
    );
  });
});
