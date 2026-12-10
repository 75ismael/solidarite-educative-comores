import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {SocialLinks} from './SocialLinks';

describe('SocialLinks', () => {
    it('affiche les liens vers les réseaux sociaux', () => {
        render(<SocialLinks />);

        const links = screen.getAllByRole('link');
        expect(links.length).toBeGreaterThan(0);

        links.forEach((link) => {
            expect(link).toHaveAttribute('href');
        });
    });
});
