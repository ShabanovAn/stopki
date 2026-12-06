import { searchSorts, type SearchSort } from '@stopki/shared';

export interface SearchState {
  q: string;
  city: string;
  workModes: string[];
  employmentTypes: string[];
  experienceLevels: string[];
  professions: string[];
  industries: string[];
  countries: string[];
  salaryMin: string;
  currency: string;
  days: string;
  sort: SearchSort;
}

export const emptySearchState: SearchState = {
  q: '',
  city: '',
  workModes: [],
  employmentTypes: [],
  experienceLevels: [],
  professions: [],
  industries: [],
  countries: ['RU'],
  salaryMin: '',
  currency: '',
  days: '7',
  sort: 'relevance',
};

function list(value: string | null): string[] {
  return value ? value.split(',').filter(Boolean) : [];
}

export function parseSearchState(params: URLSearchParams): SearchState {
  const sort = params.get('sort');
  const workModes = list(params.get('workModes'));
  const countriesRaw = params.get('countries');

  return {
    q: params.get('q') ?? '',
    city: params.get('city') ?? '',
    workModes,
    employmentTypes: list(params.get('employmentTypes')),
    experienceLevels: list(params.get('experienceLevels')),
    professions: list(params.get('professions')),
    industries: list(params.get('industries')),
    // Для удалённой работы страна не ограничивает выдачу.
    countries: workModes.includes('remote') ? [] : countriesRaw ? list(countriesRaw) : ['RU'],
    salaryMin: params.get('salaryMin') ?? '',
    currency: params.get('currency') ?? '',
    days: params.get('days') ?? '7',
    sort: searchSorts.includes((sort ?? '') as SearchSort) ? (sort as SearchSort) : 'relevance',
  };
}

export function buildSearchParams(
  state: SearchState,
  extras: { limit?: number; cursor?: string } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.city.trim()) params.set('city', state.city.trim());
  if (state.workModes.length) params.set('workModes', state.workModes.join(','));
  if (state.employmentTypes.length) params.set('employmentTypes', state.employmentTypes.join(','));
  if (state.experienceLevels.length) params.set('experienceLevels', state.experienceLevels.join(','));
  if (state.professions.length) params.set('professions', state.professions.join(','));
  if (state.industries.length) params.set('industries', state.industries.join(','));
  if (!state.workModes.includes('remote') && state.countries.length) {
    params.set('countries', state.countries.join(','));
  }
  if (state.salaryMin) params.set('salaryMin', state.salaryMin);
  if (state.currency) params.set('currency', state.currency);
  if (state.days) params.set('days', state.days);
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
  count += state.professions.length;
  count += state.industries.length;
  if (state.salaryMin) count += 1;
  if (state.days && state.days !== '7') count += 1;
  const defaultCountries = state.countries.length === 1 && state.countries[0] === 'RU';
  if (!state.workModes.includes('remote') && state.countries.length > 0 && !defaultCountries) {
    count += 1;
  }
  return count;
}
