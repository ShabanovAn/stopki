export function FeatureSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="rounded-[20px] border border-white/5 bg-surface-1 p-5">
        <div className="flex items-center gap-2.5">
          <div className="skeleton h-10 w-10 rounded-xl" />
          <div className="space-y-1.5">
            <div className="skeleton h-3 w-28 rounded-full" />
            <div className="skeleton h-2.5 w-20 rounded-full" />
          </div>
        </div>
        <div className="skeleton mt-4 h-6 w-3/4 rounded-lg" />
        <div className="skeleton mt-2 h-4 w-40 rounded-lg" />
        <div className="mt-4 flex gap-2">
          <div className="skeleton h-6 w-16 rounded-full" />
          <div className="skeleton h-6 w-20 rounded-full" />
        </div>
        <div className="skeleton mt-4 h-3 w-full rounded-full" />
        <div className="skeleton mt-2 h-3 w-2/3 rounded-full" />
      </div>
    </div>
  );
}

export function FeatureError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="rounded-[20px] border border-danger/20 bg-danger/5 p-6 text-center">
      <p className="text-sm font-medium">Не удалось загрузить подборку</p>
      <p className="mt-1 text-[12px] text-ink-muted">Проверьте соединение и попробуйте снова</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-bg"
      >
        Повторить
      </button>
    </div>
  );
}
