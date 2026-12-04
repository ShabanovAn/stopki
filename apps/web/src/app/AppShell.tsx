import { Outlet } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { Icon, OfflineBanner } from '../shared/ui';
import { TabBar } from './TabBar';

export function AppShell() {
  const { state } = useAuth();
  const user = state.status === 'authenticated' ? state.user : null;
  const initial = user?.firstName?.trim().charAt(0).toUpperCase() ?? '?';

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-bg">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[560px] -translate-x-1/2 rounded-full bg-emerald/15 blur-[120px]"
      />

      <header className="relative z-10 flex items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-emerald/30 bg-emerald/10 text-emerald-light">
            <Icon name="stack" size={20} />
          </span>
          <div className="leading-tight">
            <div className="text-[17px] font-semibold tracking-tight">Стопки</div>
            <div className="text-[11px] text-ink-muted">работа в один свайп</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user?.plan === 'pro' && (
            <span className="rounded-full border border-gold/35 px-2.5 py-1 text-[10px] font-semibold tracking-[0.16em] text-gold/90">
              PRO
            </span>
          )}
          <span
            title={user ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() : 'Гость'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-surface-2 text-[13px] font-semibold text-emerald-light"
          >
            {initial}
          </span>
        </div>
      </header>

      <OfflineBanner />

      <main className="relative z-10 flex flex-1 flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+92px)]">
        <Outlet />
      </main>

      <TabBar />
    </div>
  );
}
