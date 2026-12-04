import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { AppShell } from './AppShell';
import { AiPage } from './pages/AiPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { EmployerJobPage } from './pages/EmployerJobPage';
import { EmployerPage } from './pages/EmployerPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FeedPage } from './pages/FeedPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PlanPage } from './pages/PlanPage';
import { ProfilePage } from './pages/ProfilePage';
import { SearchPage } from './pages/SearchPage';
import { AuthErrorScreen } from './screens/AuthErrorScreen';
import { SplashScreen } from './screens/SplashScreen';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 60_000,
    },
  },
});

function AppRoutes() {
  const { state, retry, refreshUser } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') {
    return <SplashScreen />;
  }

  if (state.status === 'error') {
    return <AuthErrorScreen code={state.code} message={state.message} onRetry={retry} />;
  }

  // Работодателю не нужно проходить онбординг соискателя, чтобы завести вакансию.
  const isEmployerArea = location.pathname.startsWith('/employer');
  if (!state.user.onboardingCompleted && !isEmployerArea) {
    return <OnboardingPage onDone={refreshUser} />;
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<FeedPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="favorites" element={<FavoritesPage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="jobs/:id" element={<JobDetailPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="plan" element={<PlanPage />} />
        <Route path="ai" element={<AiPage />} />
        <Route path="employer" element={<EmployerPage />} />
        <Route path="employer/jobs/:id" element={<EmployerJobPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}


