import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiClient } from '../api/client';
import { FamilyStudentIntakeModal } from './FamilyStudentIntakeModal';

describe('FamilyStudentIntakeModal', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [{ id: 1, name: 'Mathématiques', category: 'Sciences', is_active: true }],
    } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('submits single intake without email and respects silent notification default, plus displays duplicate warning on 409', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValueOnce({
        data: {
          student: {
            id: 12,
            anonymous_code: 'ELV-AB1234',
            first_name: 'Amina',
            last_name: 'Ali',
            school_year: '2026-2027',
          },
          parent_created: true,
          parent_email_placeholder: true,
          notifications_sent: false,
          created_by: 'coord@test.km',
        },
      } as never)
      .mockRejectedValueOnce({
        response: {
          status: 409,
          data: {
            code: 'DUPLICATE_STUDENT',
            detail: "Doublon détecté : l'élève Amina Ali (ELV-AB1234) existe déjà.",
            existing_student: {
              anonymous_code: 'ELV-AB1234',
              full_name: 'Amina Ali',
            },
          },
        },
      });

    render(<FamilyStudentIntakeModal isOpen={true} onClose={vi.fn()} onSuccess={onSuccess} />);

    await user.type(screen.getByPlaceholderText('Ex: Zainaba Ali'), 'Zainaba Ali');
    await user.type(screen.getByPlaceholderText('Ex: +269 332 14 55 ou 332 14 55'), '332 14 55');
    await user.type(screen.getByPlaceholderText('Ex: Moroni'), 'Moroni');
    await user.type(screen.getByPlaceholderText('Ex: Amina'), 'Amina');
    await user.type(screen.getByPlaceholderText('Ex: Ali'), 'Ali');
    await user.type(screen.getByPlaceholderText('Ex: CM2, 3ème, Tle'), '3ème');

    await user.click(screen.getByRole('button', { name: 'Créer le dossier Famille & Élève' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/pedagogy/intake/',
        expect.objectContaining({
          parent_full_name: 'Zainaba Ali',
          parent_phone: '332 14 55',
          parent_email: '',
          student_first_name: 'Amina',
          student_last_name: 'Ali',
          send_welcome_notifications: false,
        })
      );
    });

    expect(await screen.findByText(/ELV-AB1234/)).toBeInTheDocument();
    expect(onSuccess).toHaveBeenCalledTimes(1);

    // Soumission identique -> affiche le message de dédoublonnage 409
    await user.click(screen.getByRole('button', { name: 'Créer le dossier Famille & Élève' }));
    expect(await screen.findByText(/Dédoublonnage activé/i)).toBeInTheDocument();
  });

  it('keeps send_welcome_notifications unchecked by default on bulk CSV import', async () => {
    const user = userEvent.setup();
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        total_rows: 2,
        created_count: 1,
        skipped_duplicates_count: 1,
        error_count: 0,
        send_welcome_notifications: false,
        created: [],
        skipped_duplicates: [],
        errors: [],
      },
    } as never);

    render(<FamilyStudentIntakeModal isOpen={true} onClose={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Import massif \(CSV\)/i }));

    const file = new File(['nom_parent;telephone\nTest;3321455'], 'familles.csv', { type: 'text/csv' });
    const fileInput = screen.getByLabelText('Fichier CSV des familles');
    await user.upload(fileInput, file);

    await user.click(screen.getByRole('button', { name: "Lancer l'import CSV" }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledTimes(1);
      const sentFormData = postSpy.mock.calls[0][1] as FormData;
      expect(sentFormData.get('send_welcome_notifications')).toBe('false');
    });

    expect(await screen.findByText(/1 créé\(s\)/)).toBeInTheDocument();
    expect(screen.getByText(/1 doublon\(s\) ignoré\(s\)/)).toBeInTheDocument();
  });
});
