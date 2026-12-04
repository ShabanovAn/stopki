import { Icon } from '../../shared/ui/Icon';

export function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-bg px-6">
      <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-2xl border border-emerald/30 bg-emerald/10 text-emerald-light">
        <Icon name="stack" size={30} />
      </div>
      <div className="text-center">
        <p className="text-lg font-semibold">Стопки</p>
        <p className="mt-1 text-sm text-ink-muted">Собираем вашу подборку…</p>
      </div>
    </div>
  );
}
