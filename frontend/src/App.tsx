import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Layout } from './components/Layout';
import { ScrollManager } from './components/ScrollManager';
import { HomePage } from './pages/public/HomePage';
import { PublicMissionsPage } from './pages/public/PublicMissionsPage';
import { MissionDetailPage } from './pages/public/MissionDetailPage';
import { ArticlesPage } from './pages/public/ArticlesPage';
import { TransparencyPage } from './pages/public/TransparencyPage';
import { ApplyVolunteerPage } from './pages/public/ApplyVolunteerPage';
import { RequestSupportPage } from './pages/public/RequestSupportPage';
import { ConfidentialReportPage } from './pages/public/ConfidentialReportPage';
import { AboutPage } from './pages/public/AboutPage';
import { ProgramsPage } from './pages/public/ProgramsPage';
import { SafeguardingCharterPage } from './pages/public/SafeguardingCharterPage';
import { ContactPage } from './pages/public/ContactPage';
import { ImpactReportPage } from './pages/public/ImpactReportPage';
import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { ConfirmEmailPage } from './pages/auth/ConfirmEmailPage';
import { ProfilePage } from './pages/auth/ProfilePage';
import { DashboardRouter } from './pages/dashboard/DashboardRouter';
import { AdminControlDashboard } from './pages/admin/AdminControlDashboard';
import { CoordinatorDashboard } from './pages/coordinator/CoordinatorDashboard';
import { useAuth } from './context/AuthContext';
import { MaintenancePage } from './pages/public/MaintenancePage';
import { PublishMissionPage } from './pages/public/PublishMissionPage';
import { MentorProfileSetupPage } from './pages/volunteer/MentorProfileSetupPage';
import { ErrorPage } from './pages/public/ErrorPage';
import { AppErrorBoundary } from './components/AppErrorBoundary';

const RoleGuard: React.FC<{ allowedRoles: string[]; children: React.ReactNode }> = ({
  allowedRoles,
  children,
}) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  const allowed =
    allowedRoles.includes(user.role) || Boolean(user.is_superuser) || Boolean(user.is_staff);
  return allowed ? <>{children}</> : <Navigate to="/dashboard" replace />;
};

export const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ScrollManager />
          <Routes>
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="a-propos" element={<AboutPage />} />
            <Route path="programmes" element={<ProgramsPage />} />
            <Route path="charte-ethique" element={<SafeguardingCharterPage />} />
            <Route path="missions" element={<PublicMissionsPage />} />
            <Route path="missions/:id" element={<MissionDetailPage />} />
            <Route path="publier-mission" element={<PublishMissionPage />} />
            <Route path="actualites" element={<ArticlesPage />} />
            <Route path="transparence" element={<TransparencyPage />} />
            <Route path="rapport-impact" element={<ImpactReportPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="devenir-benevole" element={<ApplyVolunteerPage />} />
            <Route path="configurer-profil" element={<MentorProfileSetupPage />} />
            <Route path="demande-soutien" element={<RequestSupportPage />} />
            <Route path="signalement-protection" element={<ConfidentialReportPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="mot-de-passe-oublie" element={<ForgotPasswordPage />} />
            <Route path="reinitialiser-mot-de-passe" element={<ResetPasswordPage />} />
            <Route path="confirmer-inscription" element={<ConfirmEmailPage />} />
            <Route path="profil" element={<ProfilePage />} />
            <Route path="dashboard" element={<DashboardRouter />} />
            <Route
              path="admin-control"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'TECH']}>
                  <AdminControlDashboard />
                </RoleGuard>
              }
            />
            <Route
              path="coordination"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'TECH', 'COORDINATOR']}>
                  <CoordinatorDashboard />
                </RoleGuard>
              }
            />
            <Route path="erreur" element={<ErrorPage />} />
            <Route path="403" element={<ErrorPage code="403" />} />
            <Route path="404" element={<ErrorPage code="404" />} />
            <Route path="500" element={<ErrorPage code="500" />} />
            <Route path="*" element={<ErrorPage code="404" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </AppErrorBoundary>
  );
};

export default App;
