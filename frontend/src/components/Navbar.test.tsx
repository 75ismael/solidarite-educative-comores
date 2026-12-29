import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Navbar } from './Navbar';

const logoutMock = vi.fn();

const authState: {
  user: Record<string, unknown> | null;
  isAuthenticated: boolean;
  logout: () => void;
} = {
  user: null,
  isAuthenticated: false,
  logout: logoutMock,
};

vi.mock('../context/AuthContext', () => ({
  useAuth: () => authState,
}));

describe('Navbar', () => {
  beforeEach(() => {
    logoutMock.mockClear();
    authState.user = null;
    authState.isAuthenticated = false;
  });

  it('applique la surface translucide homogène et affiche Mon compte + Faire un don hors connexion', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Navbar />
      </MemoryRouter>
    );

    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    expect(header?.style.backdropFilter).toBe('saturate(180%) blur(16px)');
    expect(header?.style.borderBottom).toContain('1px solid');

    expect(screen.getByRole('link', { name: 'Accueil' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /L'Association/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Missions/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Actualités' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact' })).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Faire un don' })).toHaveAttribute('href', '/faire-un-don');
    expect(screen.getByRole('link', { name: 'Mon compte' })).toHaveAttribute('href', '/login');
  });

  it('regroupe Coordination, Profil et Déconnexion dans un menu déroulant unique lorsque connecté', async () => {
    const user = userEvent.setup();
    authState.isAuthenticated = true;
    authState.user = {
      id: 8,
      username: 'coordinateur',
      first_name: 'Nadia',
      last_name: 'Soilihi',
      role: 'COORDINATOR',
      avatar_url: '',
    };

    render(
      <MemoryRouter initialEntries={['/']}>
        <Navbar />
      </MemoryRouter>
    );

    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).not.toBeInTheDocument();

    const accountBtn = screen.getByRole('button', { name: 'Menu du compte' });
    await user.click(accountBtn);

    const menu = screen.getByRole('menu', { name: 'Options du compte' });
    expect(within(menu).getByRole('menuitem', { name: 'Coordination' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(within(menu).getByRole('menuitem', { name: 'Profil' })).toHaveAttribute(
      'href',
      '/profil'
    );

    await user.click(within(menu).getByRole('menuitem', { name: 'Déconnexion' }));
    expect(logoutMock).toHaveBeenCalledTimes(1);
  });
});
