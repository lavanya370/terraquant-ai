import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LoadingState } from '../components/ui/index.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import PublicLayout from '../layouts/PublicLayout.jsx';
import HomePage from '../pages/HomePage.jsx';

const LoginPage = lazy(() => import('../pages/LoginPage.jsx'));
const DashboardPage = lazy(() => import('../pages/DashboardPage.jsx'));
const WaterAnalysisPage = lazy(() => import('../pages/WaterAnalysisPage.jsx'));
const SoilAnalysisPage = lazy(() => import('../pages/SoilAnalysisPage.jsx'));
const AirAnalysisPage = lazy(() => import('../pages/AirAnalysisPage.jsx'));
const PredictionPage = lazy(() => import('../pages/PredictionPage.jsx'));
const GlobalMapPage = lazy(() => import('../pages/GlobalMapPage.jsx'));
const TrendAnalysisPage = lazy(() => import('../pages/TrendAnalysisPage.jsx'));
const RecommendationsPage = lazy(() => import('../pages/RecommendationsPage.jsx'));
const ReportsPage = lazy(() => import('../pages/ReportsPage.jsx'));
const SettingsPage = lazy(() => import('../pages/SettingsPage.jsx'));

function LazyPage({ children }) {
  return (
    <Suspense fallback={<LoadingState label="Loading module..." />}>
      {children}
    </Suspense>
  );
}

function RequireAuth({ children }) {
  const { isAuthenticated, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <LoadingState label="Verifying authentication session..." />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public / Landing Shell */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LazyPage><LoginPage /></LazyPage>} />
      </Route>

      {/* Protected Environmental Analytics Platform Shell */}
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/dashboard" element={<LazyPage><DashboardPage /></LazyPage>} />
        <Route path="/water-analysis" element={<LazyPage><WaterAnalysisPage /></LazyPage>} />
        <Route path="/soil-analysis" element={<LazyPage><SoilAnalysisPage /></LazyPage>} />
        <Route path="/air-analysis" element={<LazyPage><AirAnalysisPage /></LazyPage>} />
        <Route path="/prediction" element={<LazyPage><PredictionPage /></LazyPage>} />
        <Route path="/map" element={<LazyPage><GlobalMapPage /></LazyPage>} />
        <Route path="/trends" element={<LazyPage><TrendAnalysisPage /></LazyPage>} />
        <Route path="/recommendations" element={<LazyPage><RecommendationsPage /></LazyPage>} />
        <Route path="/reports" element={<LazyPage><ReportsPage /></LazyPage>} />
        <Route path="/settings" element={<LazyPage><SettingsPage /></LazyPage>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
