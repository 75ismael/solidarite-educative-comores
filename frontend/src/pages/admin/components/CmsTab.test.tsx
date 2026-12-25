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

  it('permet de créer et prévisualiser un e-mail Anniversaire depuis le Studio E-mails CMS', async () => {
    (apiClient.get as any).mockImplementation((url: string) => {
      if (url.includes('/emails/')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });
    (apiClient.post as any).mockImplementation((url: string) => {
      if (url === '/cms/emails/preview/') {
        return Promise.resolve({
          data: {
            subject: 'Joyeux anniversaire Amina !',
            html: '<div>Aperçu HTML</div>',
            estimated_recipients_count: 3,
          },
        });
      }
      return Promise.resolve({ data: { id: 99 } });
    });

    render(<CmsTab />);

    fireEvent.click(screen.getByRole('button', { name: /E-mails & Campagnes/i }));
    await waitFor(() =>
      expect(screen.getByText(/Studio E-mails & Campagnes/i)).toBeInTheDocument()
    );

    fireEvent.click(screen.getByRole('button', { name: /\+ Anniversaire/i }));
    expect(
      screen.getByDisplayValue(/Joyeux anniversaire \{prenom\}/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Aperçu visuel/i }));
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith(
        '/cms/emails/preview/',
        expect.objectContaining({ category: 'BIRTHDAY' })
      )
    );
    expect(await screen.findByText(/3 destinataire\(s\) ciblé\(s\)/i)).toBeInTheDocument();
  });

  it("permet d'activer un e-mail automatique (Noël / Anniversaire / Ramadan)", async () => {
    (apiClient.get as any).mockImplementation((url: string) => {
      if (url === '/cms/automated-emails/') {
        return Promise.resolve({
          data: [
            {
              id: 7,
              code: 'christmas',
              name: 'Noël (25 décembre)',
              trigger_type: 'FIXED_DATE',
              is_enabled: false,
              fixed_month: 12,
              fixed_day: 25,
              scheduled_date: null,
              category: 'EVENT',
              audience: 'ALL_ACTIVE',
              audience_display: 'Tous les utilisateurs actifs',
              subject: 'Joyeux Noël !',
              preheader: '',
              greeting: 'Bonjour {prenom},',
              intro_body: 'Belles fêtes.',
              highlight_items: '',
              cta_label: '',
              cta_url: '',
              outro_body: '',
              signature: "L'équipe JeMentore",
              last_sent_at: null,
              last_sent_count: 0,
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });
    (apiClient.patch as any).mockResolvedValue({
      data: {
        id: 7,
        code: 'christmas',
        name: 'Noël (25 décembre)',
        trigger_type: 'FIXED_DATE',
        is_enabled: true,
        fixed_month: 12,
        fixed_day: 25,
        scheduled_date: null,
        category: 'EVENT',
        audience: 'ALL_ACTIVE',
        audience_display: 'Tous les utilisateurs actifs',
        subject: 'Joyeux Noël !',
        preheader: '',
        greeting: 'Bonjour {prenom},',
        intro_body: 'Belles fêtes.',
        highlight_items: '',
        cta_label: '',
        cta_url: '',
        outro_body: '',
        signature: "L'équipe JeMentore",
        last_sent_at: null,
        last_sent_count: 0,
      },
    });

    render(<CmsTab />);

    fireEvent.click(screen.getByRole('button', { name: /E-mails & Campagnes/i }));
    expect(await screen.findByText('Noël (25 décembre)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Activer$/i }));
    await waitFor(() =>
      expect(apiClient.patch).toHaveBeenCalledWith('/cms/automated-emails/7/', { is_enabled: true })
    );
  });
});
