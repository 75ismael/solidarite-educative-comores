import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Réinitialise le défilement en haut de page à chaque changement de route
 * (ou cible l'ancre #section lorsque celle-ci est précisée dans l'URL).
 */
export const ScrollManager: React.FC = () => {
  const { pathname, search, hash, key } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      const tryScrollToHash = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return true;
        }
        return false;
      };

      if (tryScrollToHash()) return;
      const timer = window.setTimeout(tryScrollToHash, 120);
      return () => window.clearTimeout(timer);
    }

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
    if (document.documentElement) {
      document.documentElement.scrollTop = 0;
    }
  }, [pathname, search, hash, key]);

  return null;
};
