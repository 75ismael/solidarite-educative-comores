import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ExternalLink, Megaphone, X } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

export interface AnnouncementPopupItem {
  id: number;
  title: string;
  message: string;
  cta_label: string;
  cta_url: string;
  is_active: boolean;
  start_at: string | null;
  end_at: string | null;
  target_audience: 'all' | 'visitors' | 'students' | 'mentors';
  frequency: 'once' | 'session' | 'always';
  priority: number;
  updated_at: string;
}

const STORAGE_PREFIX = 'jm_popup_dismissed';

function buildDismissKey(popup: AnnouncementPopupItem): string {
  return `${STORAGE_PREFIX}_${popup.id}_${popup.updated_at}`;
}

function isDismissedInStorage(popup: AnnouncementPopupItem): boolean {
  const key = buildDismissKey(popup);
  try {
    if (popup.frequency === 'once') {
      return window.localStorage.getItem(key) === '1';
    }
    if (popup.frequency === 'session') {
      return window.sessionStorage.getItem(key) === '1';
    }
  } catch {
    return false;
  }
  return false;
}

function persistDismissal(popup: AnnouncementPopupItem): void {
  const key = buildDismissKey(popup);
  try {
    if (popup.frequency === 'once') {
      window.localStorage.setItem(key, '1');
    } else if (popup.frequency === 'session') {
      window.sessionStorage.setItem(key, '1');
    }
  } catch {
    // Ignorer si le stockage navigateur est indisponible
  }
}

export const AnnouncementPopup: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [popups, setPopups] = useState<AnnouncementPopupItem[]>([]);
  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;

    apiClient
      .get<AnnouncementPopupItem[]>('/core/popups/active/', {
        headers: { 'X-Silent-Error': '1' },
      })
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setPopups(list);
      })
      .catch(() => {
        // Ne jamais bloquer le rendu si l'API échoue
        if (!cancelled) setPopups([]);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoading, user?.id]);

  const activePopup = useMemo(() => {
    return (
      popups.find((popup) => {
        const key = buildDismissKey(popup);
        if (dismissedKeys[key]) return false;
        return !isDismissedInStorage(popup);
      }) || null
    );
  }, [popups, dismissedKeys]);

  const handleClose = useCallback(() => {
    if (!activePopup) return;
    persistDismissal(activePopup);
    const key = buildDismissKey(activePopup);
    setDismissedKeys((prev) => ({ ...prev, [key]: true }));
  }, [activePopup]);

  useEffect(() => {
    if (!activePopup) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePopup, handleClose]);

  if (!activePopup) return null;

  const ctaLabel = (activePopup.cta_label || '').trim();
  const ctaUrl = (activePopup.cta_url || '').trim();
  const isExternalUrl = /^https?:\/\//i.test(ctaUrl);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-[#12355B]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-popup-title"
      aria-describedby="announcement-popup-message"
      onClick={handleClose}
    >
      <div
        className="jm-hero-scale relative w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-[0_28px_70px_-15px_rgba(18,53,91,0.35)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />

        <button
          type="button"
          onClick={handleClose}
          aria-label="Fermer l'annonce"
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-[#12355B] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3 pr-8">
            <div className="w-11 h-11 rounded-2xl bg-[#EAF7F8] border border-[#0E7C86]/25 text-[#0E7C86] flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2
                id="announcement-popup-title"
                className="font-display text-lg sm:text-xl font-bold text-[#12355B] leading-snug"
              >
                {activePopup.title}
              </h2>
            </div>
          </div>

          <p
            id="announcement-popup-message"
            className="text-sm text-slate-700 leading-relaxed whitespace-pre-line"
          >
            {activePopup.message}
          </p>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 rounded-full border border-slate-200 hover:bg-slate-50 text-[#12355B] font-bold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              Fermer
            </button>

            {ctaLabel && ctaUrl && (
              isExternalUrl ? (
                <a
                  href={ctaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleClose}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs sm:text-sm shadow-sm transition-colors"
                >
                  <span>{ctaLabel}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <Link
                  to={ctaUrl}
                  onClick={handleClose}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-xs sm:text-sm shadow-sm transition-colors"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnnouncementPopup;
