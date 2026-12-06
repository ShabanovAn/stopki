import type { SearchFilters } from '@stopki/shared';
import { describe, expect, it } from 'vitest';
import { buildSearchOrder, buildSearchWhere, parseOffset } from './query-builder';

const base: SearchFilters = {
  q: '',
  city: null,
  workModes: [],
  employmentTypes: [],
  experienceLevels: [],
  salaryMin: null,
  currency: null,
  days: null,
  country: null,
  countries: [],
  professionIds: [],
  industryIds: [],
  sort: 'relevance',
};

describe('buildSearchWhere', () => {
  it('берёт только активные вакансии', () => {
    const where = buildSearchWhere(base, true);

    expect(where.sql).toContain("status = 'active'");
    expect(where.sql).not.toContain('data_origin');
  });

  it('исключает демо-данные вне демо-режима', () => {
    const where = buildSearchWhere(base, false);

    expect(where.sql).toContain("data_origin <> 'demo'");
  });

  it('добавляет полнотекстовый поиск по заголовку, описанию и навыкам', () => {
    const where = buildSearchWhere({ ...base, q: 'frontend' }, true);

    expect(where.sql).toContain('plainto_tsquery');
    expect(where.sql).toContain('to_tsvector');
    expect(where.sql).toContain('array_to_string(skills');
    expect(where.values).toContain('frontend');
  });

  it('без валюты сравнивает зарплату в рублях', () => {
    const where = buildSearchWhere({ ...base, salaryMin: 150_000 }, true);

    expect(where.sql).toContain('salary_currency =');
    expect(where.values).toContain('RUB');
  });

  it('собирает фильтры города, формата, занятости, опыта, зарплаты и даты', () => {
    const where = buildSearchWhere(
      {
        ...base,
        city: 'Москва',
        workModes: ['remote', 'hybrid'],
        employmentTypes: ['full_time'],
        experienceLevels: ['senior'],
        salaryMin: 200_000,
        currency: 'RUB',
        days: 14,
      },
      true,
    );

    expect(where.sql).toContain('location_city ILIKE');
    expect(where.sql).toContain('work_mode::text = ANY');
    expect(where.sql).toContain('employment_type::text = ANY');
    expect(where.sql).toContain('experience_level::text = ANY');
    expect(where.sql).toContain('coalesce(salary_max, salary_min) >=');
    expect(where.sql).toContain('salary_currency =');
    expect(where.sql).toContain('make_interval');
    expect(where.values).toEqual(expect.arrayContaining(['%Москва%', 200_000, 'RUB', 14]));
  });
});

describe('buildSearchOrder', () => {
  it('по умолчанию сортирует по релевантности, если есть запрос', () => {
    const order = buildSearchOrder({ ...base, q: 'react' });

    expect(order.sql).toContain('ts_rank');
    expect(order.values).toContain('react');
  });

  it('без запроса сортирует по дате', () => {
    const order = buildSearchOrder(base);

    expect(order.sql).toContain('published_at DESC');
    expect(order.sql).not.toContain('ts_rank');
  });

  it('умеет сортировать по зарплате', () => {
    const order = buildSearchOrder({ ...base, sort: 'salary' });

    expect(order.sql).toContain('greatest');
  });
});

describe('parseOffset', () => {
  it('принимает корректные значения', () => {
    expect(parseOffset('20')).toBe(20);
    expect(parseOffset('0')).toBe(0);
    expect(parseOffset(undefined)).toBe(0);
  });

  it('сбрасывает мусор и отрицательные значения', () => {
    expect(parseOffset('abc')).toBe(0);
    expect(parseOffset('-5')).toBe(0);
    expect(parseOffset('999999')).toBe(0);
  });
});


