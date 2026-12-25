import React from 'react';
import { DonationsTab } from './components/DonationsTab';

export const FinancialOfficerDashboard: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#F7FAFC] py-6 sm:py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0E7C86]">
            Espace Gestion des Dons
          </p>
          <h1 className="font-display text-2xl font-bold text-[#12355B] mt-1">
            Suivi et validation des contributions
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Consultez les promesses de dons reçues, enregistrez les versements et mettez à jour leur suivi interne.
          </p>
        </div>

        <DonationsTab />
      </div>
    </div>
  );
};
