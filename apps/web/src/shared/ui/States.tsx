import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton rounded-lg ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="rounded-[20px] border border-white/5 bg-surface-1 p-5">
      <div className="flex items-center gap-2.5">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      </div>
      <Skeleton className="mt-4 h-5 w-3/4" />
      <Skeleton className="mt-2 h-4 w-40" />
      <Skeleton className="mt-4 h-3 w-full" />
      <Skeleton className="mt-2 h-3 w-2/3" />
    </div>
  );
}

export function EmptyState({
  icon = 'lock',
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[20px] border border-dashed border-emerald/25 bg-surface-1 p-6 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald/20 bg-emerald/5 text-emerald-light">
        <Icon name={icon} size={22} />
      </span>
      <p className="mt-3 text-sm font-medium">{title}</p>
      {description && <p className="mt-1 text-[12px] leading-snug text-ink-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Не удалось загрузить',
  description = 'Проверьте соединение и попробуйте снова',
  onRetry,
  retryLabel = 'Повторить',
}: {
  title?: string;
  description?: string;
  onRetry: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert" className="rounded-[20px] border border-danger/20 bg-danger/5 p-6 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-[12px] text-ink-muted">{description}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-bg"
      >
        {retryLabel}
      </button>
    </div>
  );
}
