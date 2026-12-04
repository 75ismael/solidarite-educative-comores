import { useEffect, useState } from 'react';

export interface SiteImagesConfig {
  hero_home: string;
  benevoles_home: string;
  familles_home: string;
  communaute_about: string;
  reussite_programmes: string;
}

export const DEFAULT_SITE_IMAGES: SiteImagesConfig = {
  hero_home: '/images/hero-mentoring.jpg',
  benevoles_home: '/images/collaborative-learning.jpg',
  familles_home: '/images/online-tutoring.jpg',
  communaute_about: '/images/mentors-community.jpg',
  reussite_programmes: '/images/student-success.jpg',
};

export function useSiteImages(): SiteImagesConfig {
  const [images, setImages] = useState<SiteImagesConfig>(DEFAULT_SITE_IMAGES);

  useEffect(() => {
    // Charge dynamiquement le fichier de configuration JSON sans recompiler l'application
    fetch('/site-images.json?v=' + Date.now())
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load site-images.json');
        return res.json();
      })
      .then((data: Partial<SiteImagesConfig>) => {
        setImages((prev) => ({
          ...prev,
          ...data,
        }));
      })
      .catch(() => {
        // En cas d'erreur ou d'absence, utilise les valeurs par défaut
      });
  }, []);

  return images;
}
