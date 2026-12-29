import React from 'react';
import { DonationsTab } from './components/DonationsTab';

export const FinancialOfficerDashboard: React.FC = () => {
  return (
    <div className="jm-apple-canvas min-h-screen py-6 sm:py-10">
      <div className="w-full px-3 sm:px-6 lg:px-8 space-y-6">
        <div className="jm-apple-card p-6 sm:p-7">
          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--jm-accent)' }}>
            Espace Gestion des Dons
          </p>
          <h1 className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--jm-text)' }}>
            Suivi et validation des contributions
          </h1>
          <p className="text-xs sm:text-sm jm-apple-muted mt-1">
            Consultez les promesses de dons reçues, enregistrez les versements et mettez à jour leur suivi interne.
          </p>
        </div>

        <DonationsTab />
      </div>
    </div>
  );
};
