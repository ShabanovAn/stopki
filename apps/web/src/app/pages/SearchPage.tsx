import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { searchSorts } from '@stopki/shared';
import { FeatureError, FeatureSkeleton } from '../../features/feed/FeedState';
import { JobCard } from '../../features/feed/JobCard';
import { FilterSheet } from '../../features/search/FilterSheet';
import {
  buildSearchParams,
  countActiveFilters,
  emptySearchState,
  parseSearchState,
  type SearchState,
} from '../../features/search/search-params';
import { useSearch } from '../../features/search/useSearch';
import { Icon } from '../../shared/ui/Icon';

const SORT_LABELS: Record<(typeof searchSorts)[number], string> = {
  relevance: 'По релевантности',
  date: 'Сначала новые',
  salary: 'По зарплате',
};

const MODE_LABEL: Record<string, string> = {
  office: 'Офис',
  hybrid: 'Гибрид',
  remote: 'Удалённо',
};

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => parseSearchState(params), [params]);
  const queryString = useMemo(() => buildSearchParams(state).toString(), [state]);

  const [query, setQuery] = useState(state.q);
  const [sheetOpen, setSheetOpen] = useState(false);
  const search = useSearch(queryString);

  const applyState = useCallback(
    (next: SearchState) => {
      setParams(buildSearchParams(next), { replace: true });
    },
    [setParams],
  );

  useEffect(() => {
    setQuery(state.q);
  }, [state.q]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === state.q) {
      return;
    }
    const timer = setTimeout(() => {
      applyState({ ...state, q: trimmed });
    }, 350);
    return () => clearTimeout(timer);
  }, [query, state, applyState]);

  const items = search.data?.pages.flatMap((page) => page.items) ?? [];
  const total = search.data?.pages[0]?.total ?? 0;
  const activeCount = countActiveFilters(state);

  const chips: Array<{ key: string; label: string; remove: () => void }> = [];
  if (state.city) {
    chips.push({ key: 'city', label: state.city, remove: () => applyState({ ...state, city: '' }) });
  }
  for (const mode of state.workModes) {
    chips.push({
      key: `mode-${mode}`,
      label: MODE_LABEL[mode] ?? mode,
      remove: () => applyState({ ...state, workModes: state.workModes.filter((item) => item !== mode) }),
    });
  }
  if (state.salaryMin) {
    chips.push({
      key: 'salary',
      label: `от ${Number(state.salaryMin).toLocaleString('ru-RU')} ₽`,
      remove: () => applyState({ ...state, salaryMin: '', currency: '' }),
    });
  }
  if (state.days) {
    chips.push({
      key: 'days',
      label: `за ${state.days} дней`,
      remove: () => applyState({ ...state, days: '' }),
    });
  }

  return (
    <section className="flex flex-1 flex-col pt-1">
      <label className="relative block">
        <span className="sr-only">Поиск вакансий</span>
        <Icon
          name="search"
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Должность, навык или компания"
          className="w-full rounded-2xl border border-white/10 bg-surface-1 py-3.5 pl-11 pr-11 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
        />
        {query.length > 0 && (
          <button
            type="button"
            aria-label="Очистить запрос"
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
          >
            <Icon name="x" size={16} />
          </button>
        )}
      </label>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {searchSorts.map((sort) => (
          <button
            key={sort}
            type="button"
            onClick={() => applyState({ ...state, sort })}
            className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[12px] ${
              state.sort === sort
                ? 'border-emerald/50 bg-emerald/15 text-emerald-light'
                : 'border-white/10 text-ink-muted'
            }`}
          >
            {SORT_LABELS[sort]}
          </button>
        ))}
      </div>

      {chips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.remove}
              className="flex items-center gap-1 rounded-full border border-emerald/30 bg-emerald/10 px-2.5 py-1 text-[11px] text-emerald-light"
            >
              {chip.label}
              <Icon name="x" size={10} />
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyState({ ...emptySearchState, q: state.q, sort: state.sort })}
            className="px-1 text-[11px] text-ink-muted underline decoration-dotted"
          >
            Сбросить
          </button>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[12px] text-ink-muted">
          {search.isPending ? 'Ищем…' : `Найдено: ${total}`}
        </p>

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[12px] text-ink"
        >
          Фильтры
          {activeCount > 0 && (
            <span className="rounded-full bg-emerald px-1.5 text-[11px] font-semibold text-bg">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div className="mt-3 space-y-3.5">
        {search.isPending && <FeatureSkeleton />}

        {search.isError && <FeatureError onRetry={() => void search.refetch()} />}

        {!search.isPending && !search.isError && items.length === 0 && (
          <div className="rounded-[20px] border border-dashed border-emerald/25 bg-surface-1 p-6 text-center">
            <p className="text-sm font-medium">Ничего не нашлось</p>
            <p className="mt-1 text-[12px] leading-snug text-ink-muted">
              Попробуйте другой запрос или снимите часть фильтров
            </p>
            <button
              type="button"
              onClick={() => applyState(emptySearchState)}
              className="mt-4 rounded-xl border border-emerald/40 px-5 py-2.5 text-sm text-emerald-light"
            >
              Сбросить поиск
            </button>
          </div>
        )}

        {items.map((job) => (
          <JobCard key={job.id} job={job} to={`/jobs/${job.id}`} />
        ))}
      </div>

      {search.hasNextPage && (
        <button
          type="button"
          onClick={() => void search.fetchNextPage()}
          disabled={search.isFetchingNextPage}
          className="mt-4 w-full rounded-xl border border-white/10 py-3 text-sm text-ink-muted disabled:opacity-50"
        >
          {search.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </button>
      )}

      <FilterSheet
        open={sheetOpen}
        state={state}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          applyState(next);
          setSheetOpen(false);
        }}
      />
    </section>
  );
}
