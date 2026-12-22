import React, { useEffect, useRef, useState } from 'react';

export type RevealVariant = 'up' | 'left' | 'right' | 'scale';

interface RevealProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  variant?: RevealVariant;
  repeat?: boolean;
}

const VARIANT_CLASSES: Record<RevealVariant, string> = {
  up: 'jm-reveal-up',
  left: 'jm-reveal-left',
  right: 'jm-reveal-right',
  scale: 'jm-reveal-scale',
};

export const Reveal: React.FC<RevealProps> = ({
  children,
  delay = 0,
  className = '',
  variant = 'up',
  repeat = true,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (!repeat) {
              observer.unobserve(entry.target);
            }
          } else if (repeat) {
            setVisible(false);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -36px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [repeat]);

  return (
    <div
      ref={ref}
      style={delay > 0 && visible ? { transitionDelay: `${delay}ms` } : undefined}
      className={`min-w-0 w-full jm-reveal ${VARIANT_CLASSES[variant]} ${visible ? 'jm-revealed' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

interface CountUpValueProps {
  value: string;
  duration?: number;
}

export const CountUpValue: React.FC<CountUpValueProps> = ({ value, duration = 1100 }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(value);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || hasAnimated.current) return;

    const match = value.trim().match(/^([^\d]*)([\d\s]+)([^\d]*)$/);
    if (!match) {
      setDisplay(value);
      return;
    }

    const prefix = match[1] || '';
    const rawNum = match[2];
    const suffix = match[3] || '';
    const target = parseInt(rawNum.replace(/\s+/g, ''), 10);

    if (Number.isNaN(target) || target <= 0) {
      setDisplay(value);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setDisplay(value);
      return;
    }

    const formatNumber = (n: number) =>
      rawNum.includes(' ') ? n.toLocaleString('fr-FR') : String(n);

    const startAnimation = () => {
      if (hasAnimated.current) return;
      hasAnimated.current = true;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(eased * target);
        setDisplay(`${prefix}${formatNumber(current)}${suffix}`);
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          setDisplay(value);
        }
      };

      requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            startAnimation();
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [value, duration]);

  return <span ref={ref}>{display}</span>;
};

export const ScrollProgressBar: React.FC = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const updateProgress = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setProgress(0);
        return;
      }
      setProgress(Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)));
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[3px] z-50 pointer-events-none bg-transparent"
    >
      <div
        style={{ width: `${progress}%` }}
        className="h-full bg-gradient-to-r from-[#12355B] via-[#0E7C86] via-[#FFB627] to-[#F26B4F] transition-[width] duration-75 ease-out"
      />
    </div>
  );
};

export const ScrollLogoSpinner: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const logoRef = useRef<HTMLImageElement>(null);
  const angleRef = useRef(0);
  const velocityRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const lastTimeRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    lastScrollYRef.current = window.scrollY || document.documentElement.scrollTop;
    lastTimeRef.current = performance.now();

    const tick = () => {
      angleRef.current = (angleRef.current + velocityRef.current) % 36000;
      velocityRef.current *= 0.91;

      if (logoRef.current) {
        logoRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
      }

      if (Math.abs(velocityRef.current) > 0.08) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        velocityRef.current = 0;
        rafRef.current = null;
      }
    };

    const onScroll = () => {
      const currentY = window.scrollY || document.documentElement.scrollTop;
      const now = performance.now();
      const deltaY = currentY - lastScrollYRef.current;
      const dt = Math.max(8, now - lastTimeRef.current);

      lastScrollYRef.current = currentY;
      lastTimeRef.current = now;

      if (Math.abs(deltaY) < 0.5) return;

      // Vitesse angulaire proportionnelle à la vitesse de défilement (sens + vers le bas, - vers le haut)
      const speedPxPerMs = deltaY / dt;
      const impulse = Math.max(-24, Math.min(24, speedPxPerMs * 6.5));
      velocityRef.current = velocityRef.current * 0.4 + impulse;

      setVisible(true);

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(tick);
      }

      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
      }, 450);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-40 pointer-events-none select-none transition-all duration-300 ease-out ${
        visible
          ? 'opacity-100 scale-100 translate-y-0'
          : 'opacity-0 scale-75 translate-y-2'
      }`}
    >
      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-[0_14px_32px_-10px_rgba(18,53,91,0.3)] flex items-center justify-center p-2.5">
        <img
          ref={logoRef}
          src="/logo-icon.png"
          alt=""
          className="w-full h-full object-contain will-change-transform"
        />
      </div>
    </div>
  );
};

