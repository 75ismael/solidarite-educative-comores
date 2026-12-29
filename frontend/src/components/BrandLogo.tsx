import React from 'react';

export interface BrandLogoProps {
  /** 'light' pour fonds clairs, 'dark' pour fonds sombres, 'auto' suit prefers-color-scheme. */
  variant?: 'light' | 'dark' | 'auto';
  className?: string;
  alt?: string;
  /** Masque le micro-sous-texte pour les barres compactes (hauteur <= 64px). */
  hideTagline?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'light',
  className = 'h-10 w-auto object-contain',
  alt = 'JeMentore — Apprendre • Évoluer • Réussir',
  hideTagline = false,
}) => {
  if (hideTagline) {
    const wordmarkColor = variant === 'dark' ? 'text-white' : 'text-[#12355B]';
    const leftPetalColor = variant === 'dark' ? '#FFFFFF' : '#12355B';
    return (
      <span
        className={`inline-flex items-center gap-2 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          viewBox="0 0 40 40"
          className="h-8 w-8 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <ellipse cx="20" cy="8.5" rx="4.6" ry="7.5" fill="#F26B4F" />
          <ellipse cx="31.5" cy="20" rx="7.5" ry="4.6" fill="#FFB627" />
          <ellipse cx="20" cy="31.5" rx="4.6" ry="7.5" fill="#0E7C86" />
          <ellipse cx="8.5" cy="20" rx="7.5" ry="4.6" fill={leftPetalColor} />
          <circle cx="20" cy="20" r="3.4" fill="#FFFFFF" />
        </svg>
        <span className="font-sans text-[1.2rem] sm:text-[1.35rem] font-extrabold tracking-[-0.03em] leading-none">
          <span className="text-[#F26B4F]">Je</span>
          <span className={wordmarkColor}>Mentore</span>
        </span>
      </span>
    );
  }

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
