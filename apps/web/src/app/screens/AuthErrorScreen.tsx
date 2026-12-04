import { Icon } from '../../shared/ui/Icon';

interface AuthErrorScreenProps {
  code: string;
  message: string;
  onRetry: () => void;
}

export function AuthErrorScreen({ code, message, onRetry }: AuthErrorScreenProps) {
  const insideTelegram = code === 'AUTH_REQUIRED';

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center gap-6 bg-bg px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald/25 bg-emerald/10 text-emerald-light">
        <Icon name="lock" size={28} />
      </div>

      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">Стопки</h1>
        <p className="text-sm leading-relaxed text-ink-muted">{message}</p>
        <p className="text-[11px] uppercase tracking-widest text-ink-muted/60">{code}</p>
      </div>

      <div className="flex w-full max-w-[280px] flex-col gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="rounded-xl bg-emerald px-5 py-3 text-sm font-semibold text-bg transition-transform active:scale-[0.98]"
        >
          Повторить
        </button>

        {insideTelegram ? (
          <p className="text-[12px] leading-snug text-ink-muted">
            Откройте «Стопки» из Telegram — приложение работает внутри мессенджера
          </p>
        ) : (
          <p className="text-[12px] leading-snug text-ink-muted">
            Если вы в Telegram — попробуйте перезапустить приложение кнопкой «Повторить»
          </p>
        )}
      </div>
    </div>
  );
}
