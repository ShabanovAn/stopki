import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { AppShell } from './AppShell';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { FeedPage } from './pages/FeedPage';
import { JobDetailPage } from './pages/JobDetailPage';
import { OnboardingPage } from './pages/OnboardingPage';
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

  if (state.status === 'loading') {
    return <SplashScreen />;
  }

  if (state.status === 'error') {
    return <AuthErrorScreen code={state.code} message={state.message} onRetry={retry} />;
  }

  if (!state.user.onboardingCompleted) {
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

