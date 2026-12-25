import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SessionFeedbackTab } from './SessionFeedbackTab';
import { apiClient } from '../../../api/client';

describe('SessionFeedbackTab (Suivi problèmes & notes admin)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("affiche les problèmes cochés par le bénévole et permet à l'admin de prendre note", async () => {
    const user = userEvent.setup();
    const baseItem = {
      id: 12,
      session: 45,
      session_title: 'Révision Fractions',
      scheduled_at: '2026-12-25T14:00:00Z',
      subject_name: 'Mathématiques',
      student_name: 'Nassim Ali',
      student_code: 'ELV-101',
      volunteer_name: 'Salim Bacar',
      volunteer_email: 'salim@test.km',
      attendance_display: 'Élève présent(e)',
      duration_actual_minutes: 90,
      understanding_level: 3,
      topics_covered: 'Fractions',
      remaining_difficulties: '',
      next_steps: '',
      encountered_issues: ['CONNECTIVITY'],
      encountered_issues_labels: ['Connexion internet / réseau instable'],
      mentoring_positives: ['GOOD_PROGRESS'],
      mentoring_positives_labels: ['Progrès nets observés'],
      improvement_suggestions: 'Prévoir des exercices hors ligne.',
      liaison_note_updated: true,
      admin_follow_up_status: 'IN_REVIEW' as const,
      admin_follow_up_status_display: 'Pris en note / À suivre',
      admin_notes: '',
      admin_reviewed_by_name: '',
      admin_reviewed_at: null,
      submitted_at: '2026-12-25T16:00:00Z',
    };

    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: [baseItem] } as any);
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        ...baseItem,
        admin_notes: 'Fiches PDF envoyées par e-mail.',
        admin_follow_up_status: 'RESOLVED',
        admin_follow_up_status_display: 'Résolu',
        admin_reviewed_by_name: 'Admin JeMentore',
      },
    } as any);

    render(<SessionFeedbackTab />);

    expect(await screen.findByText('Révision Fractions')).toBeInTheDocument();
    expect(screen.getByText('Connexion internet / réseau instable')).toBeInTheDocument();
    expect(screen.getByText('Prévoir des exercices hors ligne.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Prendre note/i }));
    const textarea = screen.getByPlaceholderText(/Contacter la famille/i);
    await user.type(textarea, 'Fiches PDF envoyées par e-mail.');
    await user.selectOptions(screen.getByRole('combobox'), 'RESOLVED');
    await user.click(screen.getByRole('button', { name: /Enregistrer la note/i }));

    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith('/sessions/reports/12/admin-notes/', {
        admin_notes: 'Fiches PDF envoyées par e-mail.',
        admin_follow_up_status: 'RESOLVED',
      });
    });

    expect(await screen.findByText(/Fiches PDF envoyées par e-mail\./i)).toBeInTheDocument();
  });
});
