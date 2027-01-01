import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ProfilePage } from './ProfilePage';
import { apiClient } from '../../api/client';

const mockUpdateUser = vi.fn();

const baseMockUser = {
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

let currentMockUser: any = { ...baseMockUser };

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: currentMockUser,
    isAuthenticated: true,
    isLoading: false,
    updateUser: mockUpdateUser,
  }),
}));

describe('ProfilePage - Vérification modification e-mail et téléphone', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentMockUser = { ...baseMockUser };
  });

  it("exige un code de vérification avant d'appliquer un nouveau numéro de téléphone ou e-mail", async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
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
            user: { ...currentMockUser, phone: '+269 339 99 88' },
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

  it("propose uniquement Femme et Homme sans upload ni URL externe, et attribue automatiquement l'avatar", async () => {
    const user = userEvent.setup();
    currentMockUser = {
      ...baseMockUser,
      is_verified: false,
      has_active_pairing: false,
      identity_locked: false,
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      data: {
        ...currentMockUser,
        gender: 'MALE',
        gender_display: 'Homme',
        avatar_display: '/images/avatar-male.svg',
      },
    } as any);

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Avatar du profil/i)).toBeInTheDocument();
    expect(screen.queryByText(/Choisir une photo/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/URL d'image externe/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Non précisé/i })).not.toBeInTheDocument();

    const maleBtn = screen.getByRole('button', { name: /Homme/i });
    await user.click(maleBtn);

    const previewImg = screen.getByAltText('Aminata Said') as HTMLImageElement;
    expect(previewImg.getAttribute('src')).toBe('/images/avatar-male.svg');

    await user.click(screen.getByRole('button', { name: /Enregistrer mon profil/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/auth/me/', expect.objectContaining({
        gender: 'MALE',
        remove_avatar: true,
        avatar_url: '',
      }));
    });

    expect(mockUpdateUser).toHaveBeenCalledWith(
      expect.objectContaining({
        gender: 'MALE',
        avatar_display: '/images/avatar-male.svg',
      })
    );
  });

  it("exige le choix Femme ou Homme si le compte existant a un genre non précisé", async () => {
    const user = userEvent.setup();
    currentMockUser = {
      ...baseMockUser,
      is_verified: false,
      has_active_pairing: false,
      identity_locked: false,
      gender: 'UNSPECIFIED',
      gender_display: 'Non précisé',
      avatar_display: '/images/avatar-neutral.svg',
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      return Promise.resolve({ data: {} } as any);
    });

    const patchSpy = vi.spyOn(apiClient, 'patch');

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Sélectionnez Femme ou Homme ci-dessous/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Enregistrer mon profil/i }));

    expect(await screen.findByText(/Veuillez choisir votre sexe \(Femme ou Homme\)/i)).toBeInTheDocument();
    expect(patchSpy).not.toHaveBeenCalled();
  });

  it("garde un seul aperçu d'avatar, regroupe les badges territoriaux sans sticky, laisse birth_date vide et ne coupe pas l'e-mail", async () => {
    currentMockUser = {
      ...baseMockUser,
      birth_date: null,
      email: 'ismael75ahamada@gmail.com',
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      return Promise.resolve({ data: [] } as any);
    });

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    // Un seul aperçu d'avatar (pas d'images dupliquées dans Femme / Homme)
    const previewImg = await screen.findByAltText('Aminata Said');
    expect(previewImg).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(1);

    // Une seule section "Présentation / Biographie courte" et un seul bouton "Enregistrer mon profil"
    expect(screen.getAllByLabelText(/Présentation \/ Biographie courte/i)).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /Enregistrer mon profil/i })).toHaveLength(1);

    // Contexte territorial regroupé en haut de la section territoriale sans sticky flottant
    const territorySection = screen.getByRole('region', { name: /Territoire et rattachement/i });
    const territoryBadges = screen.getByRole('region', { name: /Contexte territorial actif/i });
    expect(territorySection).toContainElement(territoryBadges);
    expect(territoryBadges.className).not.toContain('sticky');

    // Date de naissance vide si absente en base
    const birthInput = screen.getByLabelText(/Date de naissance/i) as HTMLInputElement;
    expect(birthInput.value).toBe('');

    // E-mail non coupé avec break-all
    const emailEl = screen.getByText('ismael75ahamada@gmail.com');
    expect(emailEl.className).not.toContain('break-all');
    expect(emailEl.className).toContain('whitespace-nowrap');
  });

  it("verrouille l'origine validée avec badge Validée/lien coordination et affiche l'info non bloquante si résidence modifiée avec binôme actif", async () => {
    const user = userEvent.setup();
    currentMockUser = {
      ...baseMockUser,
      origin_city: 11,
      origin_city_name: 'Moroni',
      origin_verified: true,
      has_active_pairing: true,
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      if (url === '/territories/islands/') {
        return Promise.resolve({
          data: [{ id: 1, code: 'NGAZIDJA', name: 'Ngazidja (Grande Comore)', is_active: true }],
        } as any);
      }
      if (url === '/territories/cities/') {
        return Promise.resolve({
          data: [
            { id: 11, island: 1, island_code: 'NGAZIDJA', island_name: 'Ngazidja (Grande Comore)', name: 'Moroni', is_active: true },
          ],
        } as any);
      }
      return Promise.resolve({ data: [] } as any);
    });

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Validée')).toBeInTheDocument();
    expect(screen.getByLabelText(/Île d'origine/i)).toBeDisabled();
    expect(screen.getByLabelText(/Ville d'origine/i)).toBeDisabled();
    const changeLink = screen.getByRole('link', { name: /Demander un changement de rattachement/i });
    expect(changeLink).toHaveAttribute('href', '/contact?objet=rattachement');

    // Modification de la résidence actuelle avec un binôme actif -> bandeau non bloquant
    expect(screen.queryByText(/Ce changement sera signalé à votre coordination\./i)).not.toBeInTheDocument();
    const resCityInput = screen.getByLabelText(/Ville \/ Village \(résidence actuelle\)/i);
    await user.clear(resCityInput);
    await user.type(resCityInput, 'Marseille');
    expect(screen.getByText(/Ce changement sera signalé à votre coordination\./i)).toBeInTheDocument();
  });

  it("verrouille Prénom, Nom, Sexe et Date de naissance quand le compte est validé et affiche le lien de rectification", async () => {
    const user = userEvent.setup();
    currentMockUser = {
      ...baseMockUser,
      is_verified: true,
      identity_locked: true,
      birth_date: null,
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      return Promise.resolve({ data: [] } as any);
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      data: { ...currentMockUser, bio: 'Nouvelle présentation' },
    } as any);

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Identité vérifiée')).toBeInTheDocument();
    expect(screen.getByLabelText(/Prénom \*/i)).toBeDisabled();
    expect(screen.getByLabelText(/^Nom \*/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: /Femme/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Homme/i })).toBeDisabled();
    const birthInput = screen.getByLabelText(/Date de naissance/i) as HTMLInputElement;
    expect(birthInput).toBeDisabled();
    expect(birthInput.value).toBe('');

    const reportBtn = screen.getByRole('button', { name: /Signaler une erreur sur mon identité/i });
    await user.click(reportBtn);
    expect(screen.getByRole('link', { name: /Contacter la coordination/i })).toHaveAttribute(
      'href',
      '/contact?objet=identite'
    );

    // La bio reste modifiable et l'envoi n'inclut pas les champs d'identité verrouillés
    const bioInput = screen.getByLabelText(/Présentation \/ Biographie courte/i);
    await user.clear(bioInput);
    await user.type(bioInput, 'Nouvelle présentation');
    await user.click(screen.getByRole('button', { name: /Enregistrer mon profil/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/auth/me/', expect.objectContaining({
        bio: 'Nouvelle présentation',
      }));
    });
    const sentPayload = patchSpy.mock.calls[0][1] as Record<string, unknown>;
    expect(sentPayload).not.toHaveProperty('first_name');
    expect(sentPayload).not.toHaveProperty('last_name');
    expect(sentPayload).not.toHaveProperty('gender');
    expect(sentPayload).not.toHaveProperty('birth_date');
  });

  it("gère le type de mentorat, le badge établissement et le partage école/institution opt-in révocable immédiatement", async () => {
    const user = userEvent.setup();
    currentMockUser = { ...baseMockUser };

    let currentProfileState = {
      id: 12,
      user: 5,
      user_details: currentMockUser,
      subjects: [],
      subjects_details: [],
      levels_can_teach: 'TOUS',
      levels_can_teach_display: 'Tous niveaux',
      languages: 'Français, Shicomori',
      profession_or_studies: 'Licence Maths',
      experience: '',
      availabilities: 'Week-end',
      hours_per_week: 2,
      verification_status: 'VERIFIED',
      verification_status_display: 'Vérifié',
      is_available_for_new_student: true,
      mentor_type: 'etudiant',
      mentor_type_display: 'Étudiant·e',
      institution_name: 'Université des Comores',
      institution_type: 'UNIVERSITE',
      institution_type_display: 'Université / Grande école',
      institution_verified: true,
      share_hours_with_institution: false,
      allow_bonus_attestation: false,
      consent_updated_at: null as string | null,
      created_at: '2026-01-01T00:00:00Z',
    };

    vi.spyOn(apiClient, 'get').mockImplementation((url: string) => {
      if (url === '/auth/me/') {
        return Promise.resolve({ data: currentMockUser } as any);
      }
      if (url === '/auth/contact-change/') {
        return Promise.resolve({ data: [] } as any);
      }
      if (url === '/volunteering/profile/me/') {
        return Promise.resolve({ data: currentProfileState } as any);
      }
      return Promise.resolve({ data: [] } as any);
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockImplementation((url: string, data: any) => {
      if (url === '/volunteering/profile/me/') {
        const instChanged =
          typeof data?.institution_name === 'string' &&
          data.institution_name !== currentProfileState.institution_name;
        currentProfileState = {
          ...currentProfileState,
          ...data,
          institution_verified: instChanged ? false : currentProfileState.institution_verified,
          consent_updated_at: '2026-12-29T10:00:00Z',
        };
        return Promise.resolve({ data: currentProfileState } as any);
      }
      return Promise.resolve({ data: { ...currentMockUser, ...data } } as any);
    });

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Établissement vérifié')).toBeInTheDocument();
    expect(screen.getByText('Partage désactivé / révoqué')).toBeInTheDocument();

    const shareSwitch = screen.getByRole('switch', {
      name: /Partager mes heures avec mon établissement/i,
    });
    const attestationSwitch = screen.getByRole('switch', {
      name: /Autoriser l'attestation d'engagement/i,
    });

    // Activation opt-in immédiate
    await user.click(shareSwitch);
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/volunteering/profile/me/', {
        share_hours_with_institution: true,
      });
    });

    await user.click(attestationSwitch);
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/volunteering/profile/me/', {
        allow_bonus_attestation: true,
      });
    });
    expect(await screen.findByText('Partage actif')).toBeInTheDocument();

    // Révocation immédiate
    await user.click(shareSwitch);
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/volunteering/profile/me/', {
        share_hours_with_institution: false,
      });
    });
    expect(await screen.findByText(/Partage révoqué avec effet immédiat/i)).toBeInTheDocument();

    // Changement type de mentorat & établissement réinitialise la validation côté profil
    await user.selectOptions(screen.getByLabelText(/Type de mentorat/i), 'pair_eleve');
    const instInput = screen.getByLabelText(/Établissement \/ Institution/i);
    await user.clear(instInput);
    await user.type(instInput, 'Lycée Moroni');
    await user.click(screen.getByRole('button', { name: /Enregistrer mon profil/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/volunteering/profile/me/', {
        mentor_type: 'pair_eleve',
        institution_name: 'Lycée Moroni',
        institution_type: 'UNIVERSITE',
      });
    });
    expect(await screen.findByText('Non vérifié')).toBeInTheDocument();
  });
});
