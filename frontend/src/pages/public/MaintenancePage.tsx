import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  ShieldCheck,
  RefreshCw,
  Mail,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { BrandLogo } from '../../components/BrandLogo';

const AUTO_CHECK_SECONDS = 10;

export const MaintenancePage: React.FC = () => {
  const [checking, setChecking] = useState(false);
  const [countdown, setCountdown] = useState(AUTO_CHECK_SECONDS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [customMessage, setCustomMessage] = useState<string>(
    "Nous effectuons actuellement une mise à niveau technique de nos serveurs et de nos outils pédagogiques pour vous offrir un service toujours plus fluide et sécurisé."
  );
  const [estimatedDuration, setEstimatedDuration] = useState<string>(
    "Interruption habituelle de moins de 30 minutes. Rétablissement rapide."
  );

  const checkStatus = useCallback(async (isAuto = false) => {
    if (!isAuto) setChecking(true);
    try {
      const statusRes = await apiClient.get(`/cms/status/?_=${Date.now()}`);
      if (statusRes.data?.maintenance_message) {
        setCustomMessage(statusRes.data.maintenance_message);
      }
      if (statusRes.data?.estimated_duration) {
        setEstimatedDuration(`Durée estimée : ${statusRes.data.estimated_duration}`);
      }

      if (statusRes.status === 200 && statusRes.data?.maintenance_mode === false) {
        setIsOnline(true);
        setStatusMessage("Service rétabli ! Rechargement automatique de la plateforme...");
        window.setTimeout(() => {
          window.location.replace('/');
        }, 600);
        return;
      }

      if (!isAuto) {
        setIsOnline(false);
        setStatusMessage("L'intervention est toujours en cours. La page se rechargera automatiquement dès la réouverture.");
      }
    } catch {
      if (!isAuto) {
        setIsOnline(false);
        setStatusMessage("L'intervention est toujours en cours. La page se rechargera automatiquement dès la réouverture.");
      }
    } finally {
      setChecking(false);
      setCountdown(AUTO_CHECK_SECONDS);
    }
  }, []);

  useEffect(() => {
    void checkStatus(true);
  }, [checkStatus]);

  useEffect(() => {
    if (isOnline) return undefined;
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void checkStatus(true);
          return AUTO_CHECK_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOnline, checkStatus]);

  return (
    <div className="min-h-screen bg-[#F7FAFC] text-[#12355B] flex flex-col justify-between antialiased relative overflow-hidden">
      {/* Liseré supérieur JeMentore */}
      <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10">
        <div className="max-w-2xl w-full bg-white border border-slate-200/90 rounded-3xl shadow-[0_24px_60px_-22px_rgba(18,53,91,0.16)] p-6 sm:p-10 text-center space-y-6">
          <div className="flex justify-center">
            <BrandLogo variant="light" alt="JeMentore" className="h-12 w-auto object-contain" />
          </div>

          {/* Engrenages animés (dents qui circulent) */}
          <div className="flex justify-center py-1">
            <svg
              className="w-44 h-28 drop-shadow-xs"
              viewBox="0 0 210 120"
              role="img"
              aria-label="Engrenages en rotation indiquant une maintenance en cours"
            >
              {/* Grand engrenage bleu marine */}
              <g transform="translate(68 62)">
                <g className="jm-gear-cw">
                  <path
                    fill="#12355B"
                    fillRule="evenodd"
                    d="M34.68,-4.75 L43.88,-3.22 L43.88,3.22 L34.68,4.75 L32.41,13.22 L39.61,19.15 L36.39,24.73 L27.66,21.45 L21.45,27.66 L24.73,36.39 L19.15,39.61 L13.22,32.41 L4.75,34.68 L3.22,43.88 L-3.22,43.88 L-4.75,34.68 L-13.22,32.41 L-19.15,39.61 L-24.73,36.39 L-21.45,27.66 L-27.66,21.45 L-36.39,24.73 L-39.61,19.15 L-32.41,13.22 L-34.68,4.75 L-43.88,3.22 L-43.88,-3.22 L-34.68,-4.75 L-32.41,-13.22 L-39.61,-19.15 L-36.39,-24.73 L-27.66,-21.45 L-21.45,-27.66 L-24.73,-36.39 L-19.15,-39.61 L-13.22,-32.41 L-4.75,-34.68 L-3.22,-43.88 L3.22,-43.88 L4.75,-34.68 L13.22,-32.41 L19.15,-39.61 L24.73,-36.39 L21.45,-27.66 L27.66,-21.45 L36.39,-24.73 L39.61,-19.15 L32.41,-13.22Z M13,0 A13,13 0 1,0 -13,0 A13,13 0 1,0 13,0Z"
                  />
                </g>
              </g>

              {/* Moyen engrenage sarcelle */}
              <g transform="translate(132 52)">
                <g className="jm-gear-ccw">
                  <path
                    fill="#0E7C86"
                    fillRule="evenodd"
                    d="M22.59,4.31 L28.81,8.37 L26.29,14.45 L19.02,12.93 L12.93,19.02 L14.45,26.29 L8.37,28.81 L4.31,22.59 L-4.31,22.59 L-8.37,28.81 L-14.45,26.29 L-12.93,19.02 L-19.02,12.93 L-26.29,14.45 L-28.81,8.37 L-22.59,4.31 L-22.59,-4.31 L-28.81,-8.37 L-26.29,-14.45 L-19.02,-12.93 L-12.93,-19.02 L-14.45,-26.29 L-8.37,-28.81 L-4.31,-22.59 L4.31,-22.59 L8.37,-28.81 L14.45,-26.29 L12.93,-19.02 L19.02,-12.93 L26.29,-14.45 L28.81,-8.37 L22.59,-4.31Z M9,0 A9,9 0 1,0 -9,0 A9,9 0 1,0 9,0Z"
                  />
                </g>
              </g>

              {/* Petit engrenage ambre */}
              <g transform="translate(154 90) scale(0.68)">
                <g className="jm-gear-cw">
                  <path
                    fill="#FFB627"
                    fillRule="evenodd"
                    d="M22.59,4.31 L28.81,8.37 L26.29,14.45 L19.02,12.93 L12.93,19.02 L14.45,26.29 L8.37,28.81 L4.31,22.59 L-4.31,22.59 L-8.37,28.81 L-14.45,26.29 L-12.93,19.02 L-19.02,12.93 L-26.29,14.45 L-28.81,8.37 L-22.59,4.31 L-22.59,-4.31 L-28.81,-8.37 L-26.29,-14.45 L-19.02,-12.93 L-12.93,-19.02 L-14.45,-26.29 L-8.37,-28.81 L-4.31,-22.59 L4.31,-22.59 L8.37,-28.81 L14.45,-26.29 L12.93,-19.02 L19.02,-12.93 L26.29,-14.45 L28.81,-8.37 L22.59,-4.31Z M9,0 A9,9 0 1,0 -9,0 A9,9 0 1,0 9,0Z"
                  />
                </g>
              </g>
            </svg>
          </div>

          {/* Badge Statut */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 text-amber-800 text-xs sm:text-sm font-bold border border-amber-200">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FFB627] animate-pulse" />
            <span>Maintenance en cours • Rechargement automatique actif</span>
          </div>

          {/* Titre et message */}
          <div className="space-y-3">
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#12355B] tracking-tight leading-tight">
              Plateforme temporairement en maintenance
            </h1>

            <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-xl mx-auto">
              {customMessage}
            </p>
          </div>

          {/* 3 Cartes informatives rassurantes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-left">
            <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200/80 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-[#0E7C86]/10 text-[#0E7C86] flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-[#12355B]">Données protégées</h3>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Vos dossiers, carnets de liaison et compétences sont sauvegardés et intacts.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200/80 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-[#12355B]/10 text-[#12355B] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-[#12355B]">Durée estimée</h3>
              <p className="text-[11px] text-slate-500 leading-relaxed">{estimatedDuration}</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7FAFC] border border-slate-200/80 space-y-1.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-xs sm:text-sm text-[#12355B]">Séances préservées</h3>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Vos séances planifiées sont maintenues selon vos accords directs par message.
              </p>
            </div>
          </div>

          {/* Retour d'état en direct */}
          {statusMessage && (
            <div
              role="status"
              className={`p-3.5 rounded-2xl border text-xs sm:text-sm flex items-center gap-2.5 max-w-lg mx-auto ${
                isOnline
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {isOnline ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              )}
              <span className="text-left leading-snug">{statusMessage}</span>
            </div>
          )}

          {/* Boutons & Compte à rebours auto-reload */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void checkStatus(false)}
                disabled={checking || Boolean(isOnline)}
                className="w-full sm:w-auto px-6 py-3 rounded-full bg-[#12355B] hover:bg-[#0E7C86] text-white font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                <span>{checking ? 'Vérification en cours...' : 'Vérifier maintenant'}</span>
              </button>

              <a
                href="mailto:contact@jementore.fr"
                className="w-full sm:w-auto px-5 py-3 rounded-full bg-slate-100 hover:bg-slate-200 text-[#12355B] font-semibold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Mail className="w-4 h-4 text-slate-500" />
                <span>Contacter l&apos;assistance</span>
              </a>
            </div>

            {!isOnline && (
              <p className="text-xs text-slate-500" aria-live="polite">
                Vérification automatique dans <strong className="font-mono text-[#12355B]">{countdown}s</strong> — le navigateur se rechargera tout seul dès la remise en ligne.
              </p>
            )}
          </div>

          {/* Notice d'urgence protection des mineurs */}
          <div className="pt-4 border-t border-slate-200/80 text-xs text-slate-500">
            <p>
              Urgence protection des mineurs :{' '}
              <a href="mailto:protection@jementore.fr" className="text-[#D95338] font-semibold underline">
                protection@jementore.fr
              </a>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
