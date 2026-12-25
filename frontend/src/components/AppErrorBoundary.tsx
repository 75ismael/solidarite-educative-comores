import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, Home, Mail, RefreshCw } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  referenceId: string;
}

/**
 * Capture toute erreur d'exécution React non gérée pour afficher un écran de secours
 * JeMentore propre plutôt qu'une page blanche.
 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', referenceId: '' };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    const referenceId = `UI-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    return {
      hasError: true,
      errorMessage: error?.message || '',
      referenceId,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`Erreur applicative interceptée [${this.state.referenceId}] :`, error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] text-[#12355B] flex flex-col justify-between antialiased">
          <div className="h-1.5 w-full jm-logo-bar" aria-hidden="true" />

          <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
            <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200/90 shadow-[0_24px_60px_-22px_rgba(18,53,91,0.16)] p-7 sm:p-10 text-center space-y-6">
              <div className="flex justify-center">
                <BrandLogo variant="light" alt="JeMentore" className="h-11 w-auto object-contain" />
              </div>

              <div className="w-16 h-16 rounded-2xl bg-[#FFF4F1] border border-[#F26B4F]/45 text-[#D95338] flex items-center justify-center mx-auto">
                <AlertTriangle className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FFF4F1] border border-[#F26B4F]/40 text-[#D95338] text-xs font-bold">
                  Erreur 500 &bull; Incident applicatif
                  {this.state.referenceId ? ` • Réf. ${this.state.referenceId}` : ''}
                </span>
                <h1 className="font-display text-2xl font-bold text-[#12355B]">
                  Une erreur inattendue est survenue
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">
                  L&apos;affichage de cette page a été interrompu par un incident technique. Vos données restent préservées.
                </p>
              </div>

              {this.state.errorMessage && (
                <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left text-xs text-slate-600">
                  <summary className="cursor-pointer font-semibold text-[#12355B]">
                    Détails techniques pour le support
                  </summary>
                  <div className="mt-2 font-mono text-slate-600 break-words">
                    {this.state.errorMessage}
                  </div>
                </details>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, errorMessage: '', referenceId: '' });
                    window.location.reload();
                  }}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Recharger la page</span>
                </button>
                <a
                  href="/"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#FFB627] hover:bg-[#F0A412] text-[#12355B] font-bold text-sm shadow-sm transition-colors"
                >
                  <Home className="w-4 h-4" />
                  <span>Retour à l&apos;accueil</span>
                </a>
              </div>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#0E7C86]" />
                <span>
                  Si le problème persiste :{' '}
                  <a href="/contact" className="font-bold text-[#12355B] hover:underline">
                    contacter l&apos;équipe JeMentore
                  </a>
                </span>
              </div>
            </div>
          </main>
        </div>
      );
    }

    return this.props.children;
  }
}
