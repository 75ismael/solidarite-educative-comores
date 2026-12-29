import React, { Component, ErrorInfo, ReactNode, Suspense, lazy } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AlertCircle, RefreshCw } from 'lucide-react';

const VolunteerDashboard = lazy(() =>
  import('../volunteer/VolunteerDashboard').then((m) => ({ default: m.VolunteerDashboard }))
);
const FamilyDashboard = lazy(() =>
  import('../family/FamilyDashboard').then((m) => ({ default: m.FamilyDashboard }))
);
const CoordinatorDashboard = lazy(() =>
  import('../coordinator/CoordinatorDashboard').then((m) => ({ default: m.CoordinatorDashboard }))
);
const SafeguardingDashboard = lazy(() =>
  import('../safeguarding/SafeguardingDashboard').then((m) => ({ default: m.SafeguardingDashboard }))
);
const AdminControlDashboard = lazy(() =>
  import('../admin/AdminControlDashboard').then((m) => ({ default: m.AdminControlDashboard }))
);
const FinancialOfficerDashboard = lazy(() =>
  import('../admin/FinancialOfficerDashboard').then((m) => ({ default: m.FinancialOfficerDashboard }))
);
const TerritorialManagerDashboard = lazy(() =>
  import('../territories/TerritorialManagerDashboard').then((m) => ({
    default: m.TerritorialManagerDashboard,
  }))
);

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class DashboardErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Erreur d'affichage du tableau de bord:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto my-12 px-4">
          <div className="bg-white border border-rose-200 rounded-3xl shadow-lg overflow-hidden text-center">
            <div className="h-1 w-full jm-logo-bar" aria-hidden="true" />
            <div className="p-8 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-[#D95338] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-[#12355B]">
                Une interruption est survenue lors du chargement de votre espace
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                {this.state.error?.message || "Une erreur inattendue s'est produite lors de la synchronisation des données."}
              </p>
              <button
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.reload();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E7C86] hover:bg-[#0A6B74] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Actualiser mon espace
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const DashboardLoadingFallback: React.FC = () => (
  <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
    <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
    <span className="font-medium">Chargement de votre espace...</span>
  </div>
);

export const DashboardRouter: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 bg-[#F7FAFC] text-slate-600 text-sm">
        <div className="w-8 h-8 border-[3px] border-[#0E7C86]/25 border-t-[#0E7C86] rounded-full animate-spin" />
        <span className="font-medium">Chargement de votre session...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const renderDashboardByRole = () => {
    if (user.role === 'ISLAND_MANAGER' || user.role === 'CITY_MANAGER') {
      return <TerritorialManagerDashboard />;
    }
    if (user.role === 'ADMIN' || user.role === 'TECH' || user.is_superuser || user.is_staff) {
      return <AdminControlDashboard />;
    }
    switch (user.role) {
      case 'VOLUNTEER':
        if (user.email_verified && user.mentor_profile_completed === false) {
          return <Navigate to="/configurer-profil" replace />;
        }
        return <VolunteerDashboard />;
      case 'PARENT':
      case 'TEACHER':
      case 'STUDENT':
        return <FamilyDashboard />;
      case 'COORDINATOR':
        return <CoordinatorDashboard />;
      case 'SAFEGUARDING_OFFICER':
        return <SafeguardingDashboard />;
      case 'FINANCIAL_OFFICER':
        return <FinancialOfficerDashboard />;
      default:
        return <FamilyDashboard />;
    }
  };

  return (
    <DashboardErrorBoundary>
      <Suspense fallback={<DashboardLoadingFallback />}>
        {renderDashboardByRole()}
      </Suspense>
    </DashboardErrorBoundary>
  );
};
