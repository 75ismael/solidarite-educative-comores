import React from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  Home,
  Mail,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';

export type ErrorCode = '400' | '403' | '404' | '500' | '502' | '503';

interface ErrorPageProps {
  code?: ErrorCode;
  title?: string;
  message?: string;
  technicalDetail?: string;
  referenceId?: string;
  onRetry?: () => void;
}

const ERROR_PRESETS: Record<
  ErrorCode,
  {
    badge: string;
    heading: string;
    description: string;
    hint: string;
    Icon: React.ComponentType<{ className?: string }>;
    accentBg: string;
    accentText: string;
  }
> = {
  '400': {
    badge: 'Erreur 400 • Requête invalide',
    heading: 'Les informations transmises sont incomplètes ou invalides',
    description:
      'La demande n’a pas pu être traitée telle quelle. Vérifiez les données saisies ou revenez à la page précédente.',
    hint: 'Actualisez la page puis réessayez votre action.',
    Icon: AlertTriangle,
    accentBg: 'bg-[#FFF9EB] border-[#FFB627]/45',
    accentText: 'text-[#B45309]',
  },
  '404': {
    badge: 'Erreur 404 • Page introuvable',
    heading: "Cette page n'existe pas ou a été déplacée",
    description:
      "Le lien que vous avez suivi semble incomplet, obsolète ou incorrect. Aucun souci : vous pouvez retrouver l'ensemble des missions et informations depuis l'accueil.",
    hint: "Vérifiez l'orthographe de l'adresse web ou utilisez les accès directs ci-dessous.",
    Icon: Compass,
    accentBg: 'bg-[#EAF7F8] border-[#0E7C86]/25',
    accentText: 'text-[#0A6B74]',
  },
  '403': {
    badge: 'Erreur 403 • Accès restreint',
    heading: "Vous n'avez pas l'autorisation d'accéder à cette page",
    description:
      "Cet espace est réservé à un autre profil (bénévole, famille ou coordination pédagogique). Connectez-vous avec le compte approprié si besoin.",
    hint: 'Si vous pensez que cet accès devrait être ouvert sur votre compte, contactez la coordination.',
    Icon: ShieldAlert,
    accentBg: 'bg-[#FFF9EB] border-[#FFB627]/45',
    accentText: 'text-[#B45309]',
  },
  '500': {
    badge: 'Erreur 500 • Incident technique',
    heading: 'Un incident temporaire est survenu',
    description:
      "La page n'a pas pu se charger correctement suite à une erreur inattendue. Vos données et votre compte restent en sécurité.",
    hint: 'Essayez d’actualiser la page ou revenez à l’accueil. Si le problème persiste, prévenez notre équipe.',
    Icon: AlertTriangle,
    accentBg: 'bg-[#FFF4F1] border-[#F26B4F]/45',
    accentText: 'text-[#D95338]',
  },
  '502': {
    badge: 'Erreur 502 • Serveur momentanément indisponible',
    heading: 'Le service met plus de temps que prévu à répondre',
    description:
      'Une opération de redémarrage ou une surcharge passagère empêche temporairement la réponse du serveur.',
    hint: 'Patientez quelques secondes puis cliquez sur Réessayer.',
    Icon: ServerCrash,
    accentBg: 'bg-[#FFF4F1] border-[#F26B4F]/45',
    accentText: 'text-[#D95338]',
  },
  '503': {
    badge: 'Erreur 503 • Service en maintenance',
    heading: 'La plateforme est momentanément indisponible',
    description:
      'Une intervention technique est en cours pour améliorer le service. Toutes vos données restent protégées.',
    hint: 'Revenez dans quelques minutes.',
    Icon: WifiOff,
    accentBg: 'bg-[#EAF7F8] border-[#0E7C86]/25',
    accentText: 'text-[#0A6B74]',
  },
};

const VALID_CODES = new Set<ErrorCode>(['400', '403', '404', '500', '502', '503']);

export const ErrorPage: React.FC<ErrorPageProps> = ({
  code,
  title,
  message,
  technicalDetail,
  referenceId,
  onRetry,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const paramCode = searchParams.get('code') as ErrorCode | null;
  const resolvedCode: ErrorCode =
    code || (paramCode && VALID_CODES.has(paramCode) ? paramCode : '404');
  const resolvedRef = referenceId || searchParams.get('ref') || '';
  const preset = ERROR_PRESETS[resolvedCode];
  const Icon = preset.Icon;

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#F7F5F0] flex items-center justify-center px-4 sm:px-6 py-12 sm:py-16">
      <div className="jm-hero-enter max-w-2xl w-full bg-white rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-22px_rgba(18,53,91,0.16)] overflow-hidden">
        <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />

        <div className="p-6 sm:p-10 space-y-6 text-center">
          <div className="flex flex-col items-center gap-3">
            <div
              className={`w-16 h-16 rounded-2xl border flex items-center justify-center ${preset.accentBg} ${preset.accentText}`}
            >
              <Icon className="w-8 h-8" />
            </div>

            <span
              className={`inline-flex items-center px-3.5 py-1 rounded-full border text-xs font-bold ${preset.accentBg} ${preset.accentText}`}
            >
              {preset.badge}
              {resolvedRef ? ` • Réf. ${resolvedRef}` : ''}
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-[#12355B]">
              {resolvedCode}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#12355B] leading-snug">
              {title || preset.heading}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-lg mx-auto">
              {message || preset.description}
            </p>
          </div>

          {resolvedCode === '404' && location.pathname !== '/404' && location.pathname !== '/erreur' && (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 max-w-full">
              <span className="font-semibold text-slate-600 shrink-0">Adresse demandée :</span>
              <code className="font-mono text-[#12355B] truncate">{location.pathname}</code>
            </div>
          )}

          {technicalDetail && (
            <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-xs text-slate-600">
              <summary className="cursor-pointer font-semibold text-[#12355B]">
                Détails techniques pour le support
              </summary>
              <div className="mt-2 font-mono text-slate-600 break-words">
                {technicalDetail}
              </div>
            </details>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-sm transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Retour à l&apos;accueil</span>
            </Link>

            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Réessayer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoBack}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[#12355B] font-bold text-sm transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Page précédente</span>
              </button>
            )}
          </div>

          <div className="pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <span>{preset.hint}</span>
            <div className="flex items-center gap-3 shrink-0 font-bold">
              <Link to="/missions" className="text-[#0A6B74] hover:underline">
                Missions
              </Link>
              <span className="text-slate-300">&bull;</span>
              <Link
                to="/contact"
                className="inline-flex items-center gap-1 text-[#12355B] hover:text-[#0E7C86] hover:underline"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Signaler un problème</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ErrorPage;
