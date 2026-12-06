import React from 'react';
import { Clock, LogOut, ShieldAlert } from 'lucide-react';

interface SessionTimeoutModalProps {
  isOpen: boolean;
  secondsLeft: number;
  onStayConnected: () => void;
  onLogout: () => void;
}

export const SessionTimeoutModal: React.FC<SessionTimeoutModalProps> = ({
  isOpen,
  secondsLeft,
  onStayConnected,
  onLogout,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-timeout-title"
    >
      <div className="jm-hero-scale w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 text-slate-800">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6 text-[#C97A00]" />
          </div>
          <div className="space-y-1">
            <h2 id="session-timeout-title" className="text-base sm:text-lg font-extrabold text-[#12355B]">
              Session bientôt expirée
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Vous êtes inactif depuis un moment. Par mesure de sécurité, votre session sera
              fermée automatiquement dans{' '}
              <span className="font-extrabold text-[#12355B] inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#C97A00]" />
                {secondsLeft} s
              </span>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Se déconnecter
          </button>
          <button
            type="button"
            onClick={onStayConnected}
            autoFocus
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#12355B] hover:bg-[#1C4D82] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#12355B]/20 transition-colors cursor-pointer"
          >
            Rester connecté
          </button>
        </div>
      </div>
    </div>
  );
};
