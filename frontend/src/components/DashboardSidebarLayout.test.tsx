import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookOpen, Users, HeartHandshake, AlertTriangle } from 'lucide-react';
import { DashboardSidebarLayout } from './DashboardSidebarLayout';

describe('DashboardSidebarLayout', () => {
  it('affiche toutes les rubriques dans une grille responsive sans défilement horizontal masqué', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    render(
      <DashboardSidebarLayout
        title="Espace Coordination"
        subtitle="Pilotage"
        activeId="requests"
        onSelect={onSelect}
        sidebarFooter={<div>Lien raccourci mobile</div>}
        items={[
          { id: 'requests', label: 'Élèves & Demandes', icon: <BookOpen />, count: 4 },
          { id: 'volunteers', label: 'Vivier Bénévoles', icon: <Users />, count: 12, badge: '2' },
          { id: 'pairings', label: 'Binômes & Carnet', icon: <HeartHandshake />, count: 7 },
          { id: 'alerts', label: 'Alertes de suivi', icon: <AlertTriangle />, count: 1 },
        ]}
      >
        <div>Contenu actif</div>
      </DashboardSidebarLayout>
    );

    const nav = screen.getByRole('navigation');
    expect(nav.className).toContain('overflow-x-auto');
    expect(nav.className).toContain('lg:flex-col');

    const shortcutsBtn = screen.getByRole('button', { name: /Afficher les raccourcis/i });
    await user.click(shortcutsBtn);
    expect(screen.getByText('Lien raccourci mobile')).toBeInTheDocument();

    const aside = nav.closest('aside');
    const rootWrapper = aside?.parentElement;
    const contentZone = screen.getByText('Contenu actif').closest('section');

    expect(rootWrapper?.className).toContain('flex');
    expect(rootWrapper?.className).toContain('lg:min-h-screen');
    expect(rootWrapper?.className).toContain('w-full');
    expect(aside?.className).toContain('shrink-0');
    expect(aside?.className).toContain('lg:w-64');
    expect(contentZone?.className).toContain('flex-1');
    expect(contentZone?.className).toContain('min-w-0');

    // Repli / dépli du menu latéral desktop en mode icônes
    await user.click(screen.getByRole('button', { name: 'Replier le menu latéral' }));
    expect(aside?.className).toContain('lg:w-16');

    await user.click(screen.getByRole('button', { name: 'Déplier le menu latéral' }));
    expect(aside?.className).toContain('lg:w-64');

    await user.click(screen.getByRole('button', { name: /Vivier Bénévoles/i }));
    expect(onSelect).toHaveBeenCalledWith('volunteers');

    await user.click(screen.getByRole('button', { name: /Alertes de suivi/i }));
    expect(onSelect).toHaveBeenCalledWith('alerts');

    const activeBtn = screen.getByRole('button', { name: /Élèves & Demandes/i });
    expect(activeBtn.className).toContain('bg-[#0A6B74]/10');
    expect(activeBtn.className).not.toContain('bg-[#12355B]');
  });
});
