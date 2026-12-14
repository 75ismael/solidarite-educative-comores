import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CmsTab } from './CmsTab';
import { apiClient } from '../../../api/client';

vi.mock('../../../api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  extractResults: (data: any) => (Array.isArray(data) ? data : data?.results || []),
  formatApiError: (_err: any, fallback: string) => fallback,
}));

describe('CmsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('bascule sur Témoignages, FAQ et Jalons sans planter même avec des champs manquants', async () => {
    (apiClient.get as any).mockImplementation((url: string) => {
      if (url.includes('/articles/')) {
        return Promise.resolve({
          data: [
            {
              id: 1,
              title: 'Article initial',
              slug: 'article-initial',
              category: 'NEWS',
              excerpt: 'Résumé',
              content: 'Contenu',
              image_url: '',
              author_name: 'Équipe',
              is_published: true,
            },
          ],
        });
      }
      if (url.includes('/testimonials/')) {
        return Promise.resolve({
          data: [{ id: 2, name: 'Amina', role: 'Bénévole', quote: undefined, is_published: true }],
        });
      }
      if (url.includes('/faq/')) {
        return Promise.resolve({
          data: [{ id: 3, question: 'Comment participer ?', answer: undefined, category: 'Général', is_published: true }],
        });
      }
      if (url.includes('/milestones/')) {
        return Promise.resolve({
          data: [{ id: 4, year: '2026', title: 'Lancement', description: undefined, is_active: true }],
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(<CmsTab />);
    await waitFor(() => expect(screen.getByText('Article initial')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Témoignages/i }));
    await waitFor(() => expect(screen.getByText(/Amina/)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /FAQ/i }));
    await waitFor(() => expect(screen.getByText('Comment participer ?')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Jalons/i }));
    await waitFor(() => expect(screen.getByText(/2026 — Lancement/)).toBeInTheDocument());
  });
});
