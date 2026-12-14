import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { SocialLinks } from './SocialLinks';

describe('SocialLinks', () => {
    it('affiche le titre et les réseaux sociaux en attente de configuration', () => {
        render(<SocialLinks />);

        expect(
            screen.getByText('Nous rejoindre sur les réseaux sociaux')
        ).toBeInTheDocument();

        expect(screen.getByText(/Facebook/)).toBeInTheDocument();
        expect(screen.getByText(/Instagram/)).toBeInTheDocument();
        expect(screen.getByText(/TikTok/)).toBeInTheDocument();
        expect(screen.getByText(/YouTube/)).toBeInTheDocument();
        expect(screen.getAllByText(/À définir/)).toHaveLength(4);
    });
});