import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ImpactReportPage } from './ImpactReportPage';
import { apiClient } from '../../api/client';
import * as downloadUtils from '../../utils/downloadPdf';

vi.mock('../../api/client', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

describe('ImpactReportPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (apiClient.get as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: {
        report_title: 'Bilan Pilote Comores',
        generated_at: '2026-10-21',
        key_figures: {
          total_students_enrolled: 142,
          verified_volunteers: 48,
          active_pairings: 38,
          completed_sessions: 890,
          total_tutoring_hours: 1335,
          attendance_rate_percent: 95.2,
          satisfaction_rate_percent: 96.8,
        },
        geographic_coverage: [
          { island: 'Grande Comore (Ngazidja)', students_count: 92, percentage: 65 },
        ],
        financial_summary: {
          total_funds_raised_eur: 1200,
          total_funds_deployed_eur: 950,
          cost_per_hour_tutored_eur: 0.58,
        },
        commitments: ['100% gratuit pour les familles'],
      },
    });
  });

  it('triggers real PDF download when clicking Télécharger en PDF', async () => {
    const spyDownload = vi.spyOn(downloadUtils, 'downloadApiPdf').mockResolvedValue();

    render(
      <MemoryRouter>
        <ImpactReportPage />
      </MemoryRouter>
    );

    const btn = await screen.findByRole('button', { name: /Télécharger en PDF/i });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(spyDownload).toHaveBeenCalledWith(
        '/cms/impact-report/pdf/',
        'rapport-impact-jementore.pdf'
      );
    });
  });
});
