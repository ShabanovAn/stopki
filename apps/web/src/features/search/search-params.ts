import { searchSorts, type SearchSort } from '@stopki/shared';

export interface SearchState {
  q: string;
  city: string;
  workModes: string[];
  employmentTypes: string[];
  experienceLevels: string[];
  salaryMin: string;
  currency: string;
  days: string;
  country: string;
  sort: SearchSort;
}

export const emptySearchState: SearchState = {
  q: '',
  city: '',
  workModes: [],
  employmentTypes: [],
  experienceLevels: [],
  salaryMin: '',
  currency: '',
  days: '7',
  country: 'RU',
  sort: 'relevance',
};

function list(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : [];
}

export function parseSearchState(params: URLSearchParams): SearchState {
  const sort = params.get('sort');
  return {
    q: params.get('q') ?? '',
    city: params.get('city') ?? '',
    workModes: list(params.get('workModes')),
    employmentTypes: list(params.get('employmentTypes')),
    experienceLevels: list(params.get('experienceLevels')),
    salaryMin: params.get('salaryMin') ?? '',
    currency: params.get('currency') ?? '',
    days: params.get('days') ?? '7',
    country: params.get('country') ?? 'RU',
    sort: searchSorts.includes((sort ?? '') as SearchSort) ? (sort as SearchSort) : 'relevance',
  };
}

export function buildSearchParams(state: SearchState, extras: { limit?: number; cursor?: string } = {}): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.city.trim()) params.set('city', state.city.trim());
  if (state.workModes.length) params.set('workModes', state.workModes.join(','));
  if (state.employmentTypes.length) params.set('employmentTypes', state.employmentTypes.join(','));
  if (state.experienceLevels.length) params.set('experienceLevels', state.experienceLevels.join(','));
  if (state.salaryMin) params.set('salaryMin', state.salaryMin);
  if (state.currency) params.set('currency', state.currency);
  if (state.days) params.set('days', state.days);
  if (state.country) params.set('country', state.country);
  if (state.sort !== 'relevance') params.set('sort', state.sort);
  if (extras.limit) params.set('limit', String(extras.limit));
  if (extras.cursor) params.set('cursor', extras.cursor);
  return params;
}

export function countActiveFilters(state: SearchState): number {
  let count = 0;
  if (state.city.trim()) count += 1;
  count += state.workModes.length;
  count += state.employmentTypes.length;
  count += state.experienceLevels.length;
  if (state.salaryMin) count += 1;
  if (state.days && state.days !== '7') count += 1;
  if (state.country && state.country !== 'RU') count += 1;
  return count;
}


