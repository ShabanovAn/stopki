import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { FavoriteItem } from '@stopki/shared';
import { Button, EmptyState, ErrorState, Icon, SkeletonCard } from '../../shared/ui';
import { FavoriteCard } from '../../features/favorites/FavoriteCard';
import { useFavoriteActions, useFavorites } from '../../features/favorites/useFavorites';

const UNDO_WINDOW_MS = 4000;

export function FavoritesPage() {
  const favorites = useFavorites();
  const actions = useFavoriteActions();
  const [removed, setRemoved] = useState<FavoriteItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const items = favorites.data?.pages.flatMap((page) => page.items) ?? [];
  const total = favorites.data?.pages[0]?.total ?? 0;

  const remove = (item: FavoriteItem): void => {
    setRemoved(item);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setRemoved(null), UNDO_WINDOW_MS);
    void actions.remove(item.id).catch(() => setRemoved(null));
  };

  const undo = (): void => {
    if (!removed) {
      return;
    }
    const item = removed;
    setRemoved(null);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    // Возвращаем вакансию и её заметку: удаление стирает запись целиком.
    void actions
      .add(item.id)
      .then(() => (item.note ? actions.updateNote(item.id, item.note) : undefined))
      .catch(() => undefined);
  };

  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        <Icon name="heart" size={13} />
        Избранное · {total}
      </div>

      {favorites.isPending && <SkeletonCard />}

      {favorites.isError && <ErrorState onRetry={() => void favorites.refetch()} />}

      {!favorites.isPending && !favorites.isError && items.length === 0 && (
        <EmptyState
          icon="heart"
          title="Здесь пока пусто"
          description="Свайпните вакансию вправо в стопке — она появится здесь вместе с заметками"
          action={
            <Link to="/">
              <Button size="m">Перейти в стопку</Button>
            </Link>
          }
        />
      )}

      <div className="space-y-4">
        {items.map((item) => (
          <FavoriteCard
            key={item.id}
            item={item}
            onDelete={() => remove(item)}
            onSaveNote={(note) => actions.updateNote(item.id, note)}
          />
        ))}
      </div>

      {favorites.hasNextPage && (
        <button
          type="button"
          onClick={() => void favorites.fetchNextPage()}
          disabled={favorites.isFetchingNextPage}
          className="mt-4 w-full rounded-xl border border-white/10 py-3 text-sm text-ink-muted disabled:opacity-50"
        >
          {favorites.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </button>
      )}

      {removed && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-1/2 z-30 flex w-[min(420px,calc(100%-32px))] -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface-2/95 px-4 py-3 shadow-[0_12px_30px_rgba(0,0,0,0.5)] backdrop-blur">
          <span className="truncate text-[13px] text-ink">Удалено из избранного</span>
          <button type="button" onClick={undo} className="shrink-0 text-[13px] font-semibold text-emerald-light">
            Вернуть
          </button>
        </div>
      )}
    </section>
  );
}
