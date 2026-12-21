import { describe, it, expect } from 'vitest';
import { getDefaultAvatarByGender, resolveUserAvatar } from './avatar';

describe('Avatars standard automatiques', () => {
  it('sélectionne automatiquement l avatar femme, homme ou neutre selon le genre ou le prénom', () => {
    expect(getDefaultAvatarByGender('FEMALE', 'Alex')).toBe('/images/avatar-female.svg');
    expect(getDefaultAvatarByGender('MALE', 'Amina')).toBe('/images/avatar-male.svg');
    expect(getDefaultAvatarByGender('UNSPECIFIED', 'Fatima')).toBe('/images/avatar-female.svg');
    expect(getDefaultAvatarByGender('UNSPECIFIED', 'Mohamed')).toBe('/images/avatar-male.svg');
    expect(getDefaultAvatarByGender('UNSPECIFIED', 'Alex')).toBe('/images/avatar-neutral.svg');
  });

  it('priorise la photo personnalisée et retombe automatiquement sur l avatar standard', () => {
    expect(
      resolveUserAvatar({
        avatar_display: 'https://exemple.fr/photo.jpg',
        gender: 'FEMALE',
        first_name: 'Amina',
      })
    ).toBe('https://exemple.fr/photo.jpg');

    expect(
      resolveUserAvatar({
        gender: 'UNSPECIFIED',
        first_name: 'Salim',
      })
    ).toBe('/images/avatar-male.svg');

    expect(resolveUserAvatar(null)).toBe('/images/avatar-neutral.svg');
  });
});
