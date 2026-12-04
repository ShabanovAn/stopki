import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DecisiveSignal } from '@stopki/shared';
import { hapticImpact } from '../../shared/lib/telegram';
import { Icon } from '../../shared/ui/Icon';
import { FeatureError, FeatureSkeleton } from '../../features/feed/FeedState';
import { SwipeCard } from '../../features/feed/SwipeCard';
import { useCardStack } from '../../features/feed/useCardStack';
import { useFeed } from '../../features/feed/useFeed';
import { useSignals } from '../../features/feed/useSignals';

export function FeedPage() {
  const navigate = useNavigate();
  const feed = useFeed(10);
  const { cards, top, undoItem, append, decide, undo: undoStack, restore } = useCardStack();
  const signals = useSignals();
  const [flyDirection, setFlyDirection] = useState<DecisiveSignal | null>(null);

  useEffect(() => {
    if (!feed.data) {
      return;
    }
    append(feed.data.pages.flatMap((page) => page.items));
  }, [feed.data, append]);

  useEffect(() => {
    if (cards.length <= 3 && feed.hasNextPage && !feed.isFetchingNextPage) {
      void feed.fetchNextPage();
    }
  }, [cards.length, feed]);

  const commit = (kind: DecisiveSignal): void => {
    const decision = decide(kind);
    setFlyDirection(null);
    if (!decision) {
      return;
    }
    hapticImpact(kind === 'save' ? 'medium' : 'light');
    void signals.record(decision.job.id, kind).catch(() => {
      restore(decision);
    });
  };

  const undo = (): void => {
    const decision = undoStack();
    if (!decision) {
      return;
    }
    void signals.undo(decision.job.id).catch(() => {
      // Сервер уже мог удалить сигнал; карточка всё равно возвращена пользователю.
    });
  };

  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        <Icon name="sparkles" size={13} />
        {feed.data ? `Подборка · в стопке ${feed.data.pages[0]?.total ?? 0}` : 'Персональная подборка'}
      </div>

      {!top && feed.isPending && <FeatureSkeleton />}

      {!top && feed.isError && <FeatureError onRetry={() => void feed.refetch()} />}

      {!top && feed.isSuccess && !feed.hasNextPage && (
        <div className="rounded-[20px] border border-dashed border-emerald/25 bg-surface-1 p-6 text-center">
          <p className="text-sm font-medium">Стопка закончилась</p>
          <p className="mt-1 text-[12px] leading-snug text-ink-muted">
            Вы просмотрели все вакансии по текущим предпочтениям. Загляните позже — источники обновляются.
          </p>
          <button
            type="button"
            onClick={() => void feed.refetch()}
            className="mt-4 rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-bg"
          >
            Проверить снова
          </button>
        </div>
      )}

      {top && (
        <>
          <div className="relative">
            {cards.length > 2 && (
              <div
                aria-hidden="true"
                className="absolute inset-x-5 top-5 h-[calc(100%-1.25rem)] rounded-[20px] border border-emerald/10 bg-surface-1/60"
              />
            )}
            {cards.length > 1 && (
              <div
                aria-hidden="true"
                className="absolute inset-x-2.5 top-2.5 h-[calc(100%-0.625rem)] rounded-[20px] border border-emerald/15 bg-surface-1/90"
              />
            )}

            <SwipeCard
              key={top.id}
              job={top}
              flyDirection={flyDirection}
              onDecide={commit}
              onOpen={() => navigate(`/jobs/${top.id}`)}
            />
          </div>

          <div className="mt-5 flex items-start justify-center gap-10">
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setFlyDirection('skip')}
                aria-label="Пропустить вакансию"
                className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/5 text-ink-muted transition-transform active:scale-95"
              >
                <Icon name="x" size={22} />
              </button>
              <span className="text-[11px] text-ink-muted">Пропустить</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setFlyDirection('save')}
                aria-label="Сохранить вакансию"
                className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-emerald text-bg shadow-[0_10px_30px_rgba(0,201,130,0.35)] transition-transform active:scale-95"
              >
                <Icon name="heart" size={28} filled />
              </button>
              <span className="text-[11px] text-ink-muted">Сохранить</span>
            </div>
          </div>

          <p className="mt-3 text-center text-[11px] text-ink-muted/70">
            Свайп вправо — сохранить, влево — пропустить
          </p>
        </>
      )}

      {undoItem && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-1/2 z-30 flex w-[min(420px,calc(100%-32px))] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface-2/95 px-4 py-3 shadow-[0_12px_30px_rgba(0,0,0,0.5)] backdrop-blur">
          <span className="text-[13px] text-ink">
            {undoItem.kind === 'save' ? 'Сохранено в избранное' : 'Вакансия пропущена'}
          </span>
          <button type="button" onClick={undo} className="text-[13px] font-semibold text-emerald-light">
            Отменить
          </button>
        </div>
      )}
    </section>
  );
}
