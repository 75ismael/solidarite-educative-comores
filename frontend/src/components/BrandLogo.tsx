import React from 'react';

export interface BrandLogoProps {
  /** 'light' pour fonds clairs, 'dark' pour fonds sombres, 'auto' suit prefers-color-scheme. */
  variant?: 'light' | 'dark' | 'auto';
  className?: string;
  alt?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  className = 'h-10 w-auto object-contain',
  alt = 'JeMentore — Apprendre • Évoluer • Réussir',
}) => {
  if (variant === 'auto') {
    return (
      <picture>
        <source srcSet="/logo-white.png" media="(prefers-color-scheme: dark)" />
        <img src="/logo.png" alt={alt} className={className} />
      </picture>
    );
  }

  return (
    <img
      src={variant === 'dark' ? '/logo-white.png' : '/logo.png'}
      alt={alt}
      className={className}
    />
  );
};
