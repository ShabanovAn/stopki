import { Icon } from '../../shared/ui/Icon';

export function FeedPage() {
  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        <Icon name="sparkles" size={13} />
        Персональная подборка
      </div>

      <div className="relative flex flex-1 flex-col">
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-y-3 scale-[0.94] rounded-[20px] border border-emerald/10 bg-surface-1/60"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-y-1.5 scale-[0.97] rounded-[20px] border border-emerald/15 bg-surface-1/80"
        />

        <article className="relative flex min-h-[380px] flex-1 flex-col gap-4 rounded-[20px] border border-emerald/20 bg-surface-2 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2.5">
              <div className="skeleton h-10 w-10 rounded-xl" />
              <div className="space-y-1.5">
                <div className="skeleton h-3 w-24 rounded-full" />
                <div className="skeleton h-2.5 w-16 rounded-full" />
              </div>
            </div>
            <div className="skeleton h-5 w-12 rounded-full" />
          </div>

          <div className="space-y-2.5">
            <div className="skeleton h-6 w-4/5 rounded-lg" />
            <div className="skeleton h-6 w-3/5 rounded-lg" />
            <div className="skeleton mt-1 h-5 w-32 rounded-lg" />
          </div>

          <div className="flex gap-2">
            <div className="skeleton h-6 w-20 rounded-full" />
            <div className="skeleton h-6 w-16 rounded-full" />
            <div className="skeleton h-6 w-24 rounded-full" />
          </div>

          <div className="space-y-2">
            <div className="skeleton h-3 w-full rounded-full" />
            <div className="skeleton h-3 w-11/12 rounded-full" />
            <div className="skeleton h-3 w-2/3 rounded-full" />
          </div>

          <div className="mt-auto flex flex-col items-center gap-2 rounded-2xl border border-dashed border-emerald/25 bg-bg/40 px-4 py-5 text-center">
            <Icon name="lock" size={20} className="text-emerald-light" />
            <p className="text-[13px] font-medium text-ink">Каркас интерфейса</p>
            <p className="text-[12px] leading-snug text-ink-muted">
              Карточки появятся, когда подключим первый источник вакансий
            </p>
          </div>
        </article>
      </div>

      <div className="flex items-start justify-center gap-10 pt-5">
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            disabled
            aria-label="Пропустить вакансию"
            className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/5 text-ink-muted/70"
          >
            <Icon name="x" size={22} />
          </button>
          <span className="text-[11px] text-ink-muted">Пропустить</span>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            disabled
            aria-label="Сохранить вакансию"
            className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-emerald text-bg shadow-[0_10px_30px_rgba(0,201,130,0.35)]"
          >
            <Icon name="heart" size={28} filled />
          </button>
          <span className="text-[11px] text-ink-muted">Сохранить</span>
        </div>
      </div>

      <p className="mt-4 text-center text-[11px] text-ink-muted/80">
        Демо-оболочка · данные не подключены
      </p>
    </section>
  );
}
