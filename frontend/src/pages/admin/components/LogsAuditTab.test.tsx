import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiClient } from '../../../api/client';
import { AuditLogItem } from '../adminTypes';
import { LogsAuditTab } from './LogsAuditTab';

const sampleAuditLogs: AuditLogItem[] = [
  {
    id: 1,
    actor_email: 'benevole@test.km',
    actor_role: 'VOLUNTEER',
    action: 'volunteering.profile.me',
    target: 'profile',
    http_method: 'PUT',
    path: '/api/volunteering/profile/me/',
    status_code: 200,
    status: 'OK',
    details: 'champs=[bio]',
    ip_address: '127.0.0.1',
    created_at: '2026-12-20T10:00:00Z',
  },
  {
    id: 2,
    actor_email: 'finance@test.km',
    actor_role: 'FINANCIAL_OFFICER',
    action: 'finance.donations.create',
    target: 'donations:#42',
    http_method: 'POST',
    path: '/api/finance/donations/',
    status_code: 201,
    status: 'OK',
    details: 'currency=EUR',
    ip_address: '127.0.0.1',
    created_at: '2026-12-20T10:05:00Z',
  },
];

describe('LogsAuditTab', () => {
  beforeEach(() => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
      if (url.startsWith('/admin-dashboard/logs/')) {
        return {
          data: {
            source: 'journal',
            available: true,
            lines: ['gunicorn INFO Ready'],
            message: '',
          },
        } as never;
      }
      if (url.startsWith('/admin-dashboard/audit/')) {
        return {
          data: {
            results: [sampleAuditLogs[0]],
          },
        } as never;
      }
      return { data: {} } as never;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays multi-role manipulations in table and filters via /admin-dashboard/audit/', async () => {
    const user = userEvent.setup();
    render(<LogsAuditTab auditLogs={sampleAuditLogs} />);

    expect(screen.getByText('benevole@test.km')).toBeInTheDocument();
    expect(screen.getByText('finance@test.km')).toBeInTheDocument();
    expect(screen.getByText('volunteering.profile.me')).toBeInTheDocument();
    expect(screen.getByText('OK (201)')).toBeInTheDocument();

    const roleSelect = screen.getByLabelText('Filtrer par rôle');
    await user.selectOptions(roleSelect, 'VOLUNTEER');

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalledWith('/admin-dashboard/audit/?limit=150&role=VOLUNTEER');
    });

    await waitFor(() => {
      expect(screen.getByText('benevole@test.km')).toBeInTheDocument();
      expect(screen.queryByText('finance@test.km')).not.toBeInTheDocument();
    });

    await user.selectOptions(roleSelect, 'ALL');
    await waitFor(() => {
      expect(screen.getByText('finance@test.km')).toBeInTheDocument();
    });
  });
});
