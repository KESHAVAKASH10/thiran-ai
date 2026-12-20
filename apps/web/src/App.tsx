import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AppProvider, useAppContext } from '@/context/AppContext';
import { AppShell } from '@/components/layout/AppShell';
import HomePage from '@/routes/HomePage';

const DiscoverPage = lazy(() => import('@/routes/DiscoverPage'));
const AssessPage = lazy(() => import('@/routes/AssessPage'));
const LearnPage = lazy(() => import('@/routes/LearnPage'));
const ProgressPage = lazy(() => import('@/routes/ProgressPage'));
const LeaderboardPage = lazy(() => import('@/routes/LeaderboardPage'));
const AdminDashboardPage = lazy(() => import('@/routes/AdminDashboardPage'));
const BatteryHubPage = lazy(() => import('@/routes/BatteryHubPage'));
const CoachWorkspacePage = lazy(() => import('@/routes/CoachWorkspacePage'));
const LegalPage = lazy(() => import('@/routes/LegalPage'));
const SharedReportPage = lazy(() => import('@/routes/SharedReportPage'));
const LoginPage = lazy(() => import('@/routes/LoginPage'));
const OpportunitiesPage = lazy(() => import('@/routes/OpportunitiesPage'));
const TrainerCoursesPage = lazy(() => import('@/routes/TrainerCoursesPage'));
const AdminMessagePage = lazy(() => import('@/routes/AdminMessagePage'));

/** Redirects Administrators away from athlete-only learning/assessment pages to /admin */
function AthleteOnlyRoute({ children }: { children: React.ReactElement }) {
  const { currentProfile } = useAppContext();
  if (currentProfile.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

function RouteLoadingFallback() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-6xl items-center justify-center px-4 py-12">
      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-semibold text-[var(--text)]">
        <span className="h-3 w-3 animate-pulse rounded-full bg-[var(--accent)]" aria-hidden="true" />
        <span>Loading workspace…</span>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { effectiveReducedMotion } = useAppContext();
  const location = useLocation();
  const isStandaloneReport = location.pathname === '/report';

  if (isStandaloneReport) {
    return (
      <MotionConfig reducedMotion={effectiveReducedMotion ? 'always' : 'user'}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/report" element={<SharedReportPage />} />
            <Route path="*" element={<SharedReportPage />} />
          </Routes>
        </Suspense>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion={effectiveReducedMotion ? 'always' : 'user'}>
      <AppShell>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/messages" element={<AdminMessagePage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route
              path="/assess"
              element={
                <AthleteOnlyRoute>
                  <AssessPage />
                </AthleteOnlyRoute>
              }
            />
            <Route
              path="/learn"
              element={
                <AthleteOnlyRoute>
                  <LearnPage />
                </AthleteOnlyRoute>
              }
            />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/opportunities" element={<OpportunitiesPage />} />
            <Route path="/trainer" element={<TrainerCoursesPage />} />
            <Route path="/battery" element={<BatteryHubPage />} />
            <Route path="/coach" element={<CoachWorkspacePage />} />
            <Route path="/legal" element={<LegalPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AppShell>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  );
}
