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
    if (typeof URL.createObjectURL !== 'function') {
      Object.defineProperty(URL, 'createObjectURL', {
        writable: true,
        configurable: true,
        value: vi.fn(() => 'blob:mock-logo-url'),
      });
    }
    if (typeof URL.revokeObjectURL !== 'function') {
      Object.defineProperty(URL, 'revokeObjectURL', {
        writable: true,
        configurable: true,
        value: vi.fn(),
      });
    }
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

  it('permet de téléverser un fichier logo pour un partenaire via FormData', async () => {
    (apiClient.get as any).mockImplementation((url: string) => {
      if (url.includes('/partners/')) {
        return Promise.resolve({
          data: [
            {
              id: 7,
              name: 'Université des Comores',
              category: 'EDUCATION',
              category_display: 'Éducation & Université',
              description: '',
              website_url: '',
              logo_url: '',
              logo_display: '/media/partners/udc.png',
              is_active: true,
              order: 1,
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });
    (apiClient.post as any).mockResolvedValueOnce({ data: { id: 8 } });

    render(<CmsTab />);

    fireEvent.click(screen.getByRole('button', { name: /Partenaires/i }));
    await waitFor(() => expect(screen.getByText('Université des Comores')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Ajouter/i }));

    const nameInput = document.querySelector('input[required]') as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: 'Radio Moroni' } });

    const fileInput = document.getElementById('cms-partner-logo-upload') as HTMLInputElement;
    const mockFile = new File(['png-bytes'], 'radio-moroni.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [mockFile] } });

    fireEvent.click(screen.getByRole('button', { name: /^Enregistrer$/i }));

    await waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));
    const [postUrl, payload] = (apiClient.post as any).mock.calls[0];
    expect(postUrl).toBe('/cms/partners/');
    expect(payload).toBeInstanceOf(FormData);
    expect(payload.get('name')).toBe('Radio Moroni');
    expect(payload.get('logo')).toBe(mockFile);
  });
});
