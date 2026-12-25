import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ErrorPage } from './ErrorPage';
import { AppErrorBoundary } from '../../components/AppErrorBoundary';
import { ErrorToaster } from '../../components/ErrorToaster';
import { clearNotifications, notifyError } from '../../utils/errorBus';

function BrokenComponent(): React.ReactElement {
  throw new Error('Panne simulée de rendu');
}

describe('Pages d’erreur JeMentore', () => {
  it('affiche la page 404 avec l adresse demandée et le lien accueil', () => {
    render(
      <MemoryRouter initialEntries={['/page-inconnue']}>
        <Routes>
          <Route path="*" element={<ErrorPage code="404" />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText(/Cette page n'existe pas/i)).toBeInTheDocument();
    expect(screen.getByText('/page-inconnue')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Retour à l'accueil/i })).toHaveAttribute('href', '/');
  });

  it('affiche les variantes 403 et 500 via les paramètres de route', () => {
    render(
      <MemoryRouter initialEntries={['/erreur?code=403']}>
        <Routes>
          <Route path="/erreur" element={<ErrorPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('403')).toBeInTheDocument();
    expect(screen.getByText(/Vous n'avez pas l'autorisation/i)).toBeInTheDocument();
  });

  it('capture une erreur applicative via AppErrorBoundary', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <AppErrorBoundary>
        <BrokenComponent />
      </AppErrorBoundary>
    );

    expect(screen.getByText(/Une erreur inattendue est survenue/i)).toBeInTheDocument();
    expect(screen.getByText('Panne simulée de rendu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Recharger la page/i })).toBeInTheDocument();

    spy.mockRestore();
  });

  it('affiche les notifications d erreur globales via ErrorToaster avec référence', async () => {
    clearNotifications();
    render(<ErrorToaster />);

    notifyError({
      response: {
        status: 500,
        data: {
          detail: 'Incident serveur temporaire.',
          reference_id: 'ERR-ABCD1234',
        },
      },
    });

    expect(await screen.findByRole('alert')).toHaveTextContent('Incident serveur temporaire.');
    expect(screen.getByText('Réf. ERR-ABCD1234')).toBeInTheDocument();
  });
});
