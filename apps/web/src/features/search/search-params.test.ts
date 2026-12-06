import { describe, expect, it } from 'vitest';
import { buildSearchParams, countActiveFilters, emptySearchState, parseSearchState } from './search-params';

describe('search-params', () => {
  it('переживает round-trip через URL', () => {
    const params = buildSearchParams({
      ...emptySearchState,
      q: 'react',
      city: 'Москва',
      workModes: ['remote', 'hybrid'],
      salaryMin: '200000',
      days: '7',
      sort: 'date',
    });

    expect(parseSearchState(params)).toEqual({
      ...emptySearchState,
      q: 'react',
      city: 'Москва',
      workModes: ['remote', 'hybrid'],
      countries: [],
      salaryMin: '200000',
      days: '7',
      sort: 'date',
    });
  });

  it('пишет в URL период и страну по умолчанию', () => {
    const params = buildSearchParams(emptySearchState);
    expect(params.get('days')).toBe('7');
    expect(params.get('countries')).toBe('RU');
  });

  it('для удалённой работы не передаёт страну', () => {
    const params = buildSearchParams({ ...emptySearchState, workModes: ['remote'] });
    expect(params.get('countries')).toBeNull();
  });

  it('чистит неизвестные значения', () => {
    const params = new URLSearchParams('sort=мусор&workModes=remote,moon&q=%20react%20');
    const state = parseSearchState(params);

    expect(state.sort).toBe('relevance');
    expect(state.workModes).toEqual(['remote', 'moon']);
    expect(state.q).toBe(' react ');
  });

  it('считает активные фильтры', () => {
    expect(countActiveFilters(emptySearchState)).toBe(0);
    expect(
      countActiveFilters({
        ...emptySearchState,
        city: 'Казань',
        workModes: ['remote'],
        salaryMin: '100000',
        days: '30',
      }),
    ).toBe(4);
  });

  it('добавляет limit и cursor в запрос', () => {
    const params = buildSearchParams({ ...emptySearchState, q: 'qa' }, { limit: 20, cursor: '40' });
    expect(params.get('limit')).toBe('20');
    expect(params.get('cursor')).toBe('40');
  });

  it('передаёт профессии, отрасли и страны', () => {
    const params = buildSearchParams({
      ...emptySearchState,
      professions: ['it', 'design'],
      industries: ['finance'],
      countries: ['RU', 'KZ'],
    });
    expect(params.get('professions')).toBe('it,design');
    expect(params.get('industries')).toBe('finance');
    expect(params.get('countries')).toBe('RU,KZ');
  });

  it('для удалёнки очищает страны при разборе URL', () => {
    const state = parseSearchState(new URLSearchParams('workModes=remote&countries=RU'));
    expect(state.countries).toEqual([]);
  });
});
