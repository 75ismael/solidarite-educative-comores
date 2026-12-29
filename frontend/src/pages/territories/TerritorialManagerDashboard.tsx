import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { TerritorialBanner } from '../../components/TerritorialBanner';
import { TerritoriesAdminTab } from '../admin/components/TerritoriesAdminTab';
import { CoordinatorDashboard } from '../coordinator/CoordinatorDashboard';
import { BarChart3, HeartHandshake } from 'lucide-react';

export const TerritorialManagerDashboard: React.FC = () => {
  const { user } = useAuth();
  const [section, setSection] = useState<'territory' | 'coordination'>('territory');

  const scope = user?.territorial_scope;
  const isIsland = scope?.level === 'ISLAND';

  return (
    <div className="min-h-screen jm-apple-canvas">
      <div className="w-full px-3 sm:px-6 lg:px-8 pt-5 sm:pt-7 space-y-4">
        <TerritorialBanner user={user} />

        <div className="jm-apple-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider jm-apple-muted">
              {isIsland ? 'Gouvernance insulaire' : 'Gouvernance municipale'}
            </span>
            <h1 className="font-display text-lg sm:text-xl font-bold" style={{ color: 'var(--jm-text)' }}>
              {scope?.primary_office?.name || 'Espace Bureau Territorial'}
            </h1>
          </div>

          <div className="jm-apple-segmented" role="tablist" aria-label="Sections du bureau territorial">
            <button
              type="button"
              role="tab"
              aria-selected={section === 'territory'}
              onClick={() => setSection('territory')}
              className={`jm-apple-segment inline-flex items-center gap-1.5 ${
                section === 'territory' ? 'jm-apple-segment-active' : ''
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" style={{ color: 'var(--jm-accent)' }} />
              <span>Statistiques &amp; Rapports</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={section === 'coordination'}
              onClick={() => setSection('coordination')}
              className={`jm-apple-segment inline-flex items-center gap-1.5 ${
                section === 'coordination' ? 'jm-apple-segment-active' : ''
              }`}
            >
              <HeartHandshake className="w-3.5 h-3.5" style={{ color: 'var(--jm-accent)' }} />
              <span>Élèves, Mentors &amp; Affectations</span>
            </button>
          </div>
        </div>
      </div>

      {section === 'territory' ? (
        <div className="w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
          <TerritoriesAdminTab />
        </div>
      ) : (
        <CoordinatorDashboard />
      )}
    </div>
  );
};
