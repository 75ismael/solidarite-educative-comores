import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PartnersMarquee } from './PartnersMarquee';
import { Partner } from '../types';

describe('PartnersMarquee', () => {
  it('affiche uniquement les logos des partenaires en défilement fluide même avec de nombreux partenaires', () => {
    const manyPartners: Partner[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      name: `Partenaire ${idx + 1}`,
      category: 'INSTITUTIONAL',
      category_display: 'Partenaire Institutionnel',
      logo_url: '',
      logo_display: `/media/partners/logo-${idx + 1}.png`,
      website_url: idx % 2 === 0 ? `https://partner-${idx + 1}.km` : '',
      order: idx + 1,
      is_active: true,
      created_at: '2026-12-01',
    }));

    const { container } = render(
      <MemoryRouter>
        <PartnersMarquee partners={manyPartners} />
      </MemoryRouter>
    );

    const imgs = screen.getAllByAltText('Partenaire 1');
    expect(imgs.length).toBe(2);
    expect(imgs[0]).toHaveAttribute('src', '/media/partners/logo-1.png');

    // Aucun texte de nom, catégorie ni lien cliquable affiché autour du logo dans le bandeau public
    expect(screen.queryByText('Partenaire 1')).not.toBeInTheDocument();
    expect(screen.queryByText('Partenaire Institutionnel')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Partenaire/i })).not.toBeInTheDocument();

    const track = container.querySelector('.jm-marquee-track') as HTMLElement;
    expect(track).toBeTruthy();
    expect(track.style.animationDuration).toBe('48s');
  });
});
