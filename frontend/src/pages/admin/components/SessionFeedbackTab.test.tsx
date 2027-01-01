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

  it("affiche le badge neutre Carnet non signalé et un bouton Prendre note en style secondaire clair", async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: [
        {
          id: 13,
          session: 46,
          session_title: 'Séance 1 : Théorème de Pythagore & Calcul littéral',
          scheduled_at: '2026-12-26T14:00:00Z',
          subject_name: 'Mathématiques',
          student_name: 'Karim Moussa',
          student_code: 'ELV-102',
          volunteer_name: 'Nadia Soilihi',
          volunteer_email: 'nadia@test.km',
          attendance_display: 'Élève présent(e)',
          duration_actual_minutes: 60,
          understanding_level: 4,
          topics_covered: 'Pythagore',
          remaining_difficulties: '',
          next_steps: '',
          encountered_issues: [],
          encountered_issues_labels: [],
          mentoring_positives: [],
          mentoring_positives_labels: [],
          improvement_suggestions: '',
          liaison_note_updated: false,
          admin_follow_up_status: 'NONE',
          admin_follow_up_status_display: 'Aucun suivi requis',
          admin_notes: '',
          admin_reviewed_by_name: '',
          admin_reviewed_at: null,
          submitted_at: '2026-12-26T16:00:00Z',
        },
      ],
    } as any);

    render(<SessionFeedbackTab />);

    const badge = await screen.findByText('Carnet non signalé');
    expect(badge.className).not.toContain('rose');
    expect(badge.className).toContain('bg-[#F5F5F7]');

    const noteBtn = screen.getByRole('button', { name: /Prendre note/i });
    expect(noteBtn.className).toContain('bg-white');
    expect(noteBtn.className).not.toContain('bg-[#12355B]');
    expect(screen.getByText(/Séance #46/i)).toBeInTheDocument();
  });

  it("calcule exactement Tous/À examiner/Pris en note/Résolus, déduplique par coordinateur, masque l'e-mail en lecture rapide et permet de basculer entre les 4 filtres", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: [
        {
          id: 21,
          session: 101,
          session_title: 'Séance À examiner',
          scheduled_at: '2026-12-26T14:00:00Z',
          subject_name: 'Mathématiques',
          student_name: 'Amina Ali',
          student_code: 'ELV-201',
          volunteer_name: 'Fatima Said',
          volunteer_email: 'fatima@secret.km',
          attendance_display: 'Élève présent(e)',
          duration_actual_minutes: 60,
          understanding_level: 3,
          topics_covered: 'Algèbre',
          remaining_difficulties: '',
          next_steps: '',
          encountered_issues: ['CONNECTIVITY'],
          encountered_issues_labels: ['Réseau instable'],
          mentoring_positives: [],
          mentoring_positives_labels: [],
          improvement_suggestions: '',
          liaison_note_updated: true,
          admin_follow_up_status: 'IN_REVIEW',
          admin_follow_up_status_display: 'Pris en note / À suivre',
          admin_notes: 'Suivi en cours',
          admin_reviewed_by_name: 'coordinateur coordinateur',
          admin_reviewed_at: '2026-12-26T17:00:00Z',
          submitted_at: '2026-12-26T16:00:00Z',
        },
        {
          id: 22,
          session: 102,
          session_title: 'Séance Déjà résolue',
          scheduled_at: '2026-12-27T14:00:00Z',
          subject_name: 'Français',
          student_name: 'Nassim Ali',
          student_code: 'ELV-202',
          volunteer_name: 'Madi Omar',
          volunteer_email: 'madi@secret.km',
          attendance_display: 'Élève présent(e)',
          duration_actual_minutes: 60,
          understanding_level: 5,
          topics_covered: 'Grammaire',
          remaining_difficulties: '',
          next_steps: '',
          encountered_issues: ['CONNECTIVITY'],
          encountered_issues_labels: ['Réseau instable'],
          mentoring_positives: [],
          mentoring_positives_labels: [],
          improvement_suggestions: 'Résolu depuis.',
          liaison_note_updated: false,
          admin_follow_up_status: 'RESOLVED',
          admin_follow_up_status_display: 'Résolu',
          admin_notes: 'Problème réglé',
          admin_reviewed_by_name: 'coordinateur coordinateur',
          admin_reviewed_at: '2026-12-27T18:00:00Z',
          submitted_at: '2026-12-27T16:00:00Z',
        },
      ],
    } as any);

    render(<SessionFeedbackTab />);

    const tabAll = await screen.findByRole('tab', { name: 'Tous (2)' });
    const tabFlagged = screen.getByRole('tab', { name: 'À examiner (1)' });
    const tabInReview = screen.getByRole('tab', { name: 'Pris en note (1)' });
    const tabResolved = screen.getByRole('tab', { name: 'Résolus (1)' });

    expect(tabAll).toBeInTheDocument();
    expect(tabFlagged).toBeInTheDocument();
    expect(tabInReview).toBeInTheDocument();
    expect(tabResolved).toBeInTheDocument();

    // Lecture rapide : e-mail bénévole masqué (disponible dans title), reviewer dédupliqué, bouton Modifier la note clair
    expect(screen.queryByText(/fatima@secret\.km/i)).not.toBeInTheDocument();
    expect(screen.getByText('Fatima Said')).toHaveAttribute('title', 'Fatima Said (fatima@secret.km)');
    expect(screen.getAllByText(/— par coordinateur$/i)).toHaveLength(2);
    expect(screen.queryByText(/coordinateur coordinateur/i)).not.toBeInTheDocument();

    const modifyButtons = screen.getAllByRole('button', { name: /Modifier la note/i });
    expect(modifyButtons[0].className).toContain('bg-white');
    expect(modifyButtons[0].className).toContain('border-[#D1D5DB]');

    // Basculement des 4 onglets
    await user.click(tabFlagged);
    expect(screen.getByText('Séance À examiner')).toBeInTheDocument();
    expect(screen.queryByText('Séance Déjà résolue')).not.toBeInTheDocument();

    await user.click(tabInReview);
    expect(screen.getByText('Séance À examiner')).toBeInTheDocument();
    expect(screen.queryByText('Séance Déjà résolue')).not.toBeInTheDocument();

    await user.click(tabResolved);
    expect(screen.getByText('Séance Déjà résolue')).toBeInTheDocument();
    expect(screen.queryByText('Séance À examiner')).not.toBeInTheDocument();

    await user.click(tabAll);
    expect(screen.getByText('Séance À examiner')).toBeInTheDocument();
    expect(screen.getByText('Séance Déjà résolue')).toBeInTheDocument();
  });
});
