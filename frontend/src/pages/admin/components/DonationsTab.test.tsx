import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '../../../api/client';
import { DonationsTab } from './DonationsTab';

describe('DonationsTab', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('affiche les dons dans un véritable tableau avec lignes et colonnes et permet de changer le statut', async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: [
        {
          id: 5,
          donor_name: 'Amina Solidaire',
          donor_email: 'amina@don.km',
          is_anonymous: false,
          amount: '75.00',
          currency: 'EUR',
          amount_eur: '75.00',
          status: 'PLEDGED',
          status_display: 'Promesse de don',
          allocation: 'Kits scolaires',
          payment_method: 'Virement bancaire',
          received_at: '2026-12-25',
          notes: 'Promesse web',
        },
      ],
    } as any);

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        id: 5,
        donor_name: 'Amina Solidaire',
        donor_email: 'amina@don.km',
        is_anonymous: false,
        amount: '75.00',
        currency: 'EUR',
        amount_eur: '75.00',
        status: 'RECEIVED',
        status_display: 'Don encaissé et vérifié',
        allocation: 'Kits scolaires',
        payment_method: 'Virement bancaire',
        received_at: '2026-12-25',
        notes: 'Promesse web',
      },
    } as any);

    render(<DonationsTab />);

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Donateur/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Montant/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Affectation/i })).toBeInTheDocument();
    expect(screen.getByText('Amina Solidaire')).toBeInTheDocument();
    expect(screen.getByText('Kits scolaires')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Marquer encaissé/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/finance/donations/5/', { status: 'RECEIVED' });
    });
    expect(await screen.findByText('Don encaissé et vérifié')).toBeInTheDocument();
  });
});
