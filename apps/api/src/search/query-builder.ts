import { Prisma } from '@prisma/client';
import type { SearchFilters } from '@stopki/shared';

/** Единое выражение поискового документа: заголовок + описание + навыки. */
const SEARCH_DOCUMENT = Prisma.raw(
  `to_tsvector('russian', coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(array_to_string(skills, ' '), ''))`,
);

export function buildSearchWhere(filters: SearchFilters, demoMode: boolean): Prisma.Sql {
  const parts: Prisma.Sql[] = [Prisma.sql`status = 'active'`];

  if (!demoMode) {
    parts.push(Prisma.sql`data_origin <> 'demo'`);
  }

  if (filters.q.length > 0) {
    parts.push(Prisma.sql`${SEARCH_DOCUMENT} @@ plainto_tsquery('russian', ${filters.q})`);
  }

  if (filters.city) {
    parts.push(Prisma.sql`location_city ILIKE ${`%${filters.city}%`}`);
  }

  if (filters.workModes.length > 0) {
    parts.push(Prisma.sql`work_mode::text = ANY(${filters.workModes}::text[])`);
  }

  if (filters.employmentTypes.length > 0) {
    parts.push(Prisma.sql`employment_type::text = ANY(${filters.employmentTypes}::text[])`);
  }

  if (filters.experienceLevels.length > 0) {
    parts.push(Prisma.sql`experience_level::text = ANY(${filters.experienceLevels}::text[])`);
  }

  if (filters.salaryMin !== null) {
    parts.push(Prisma.sql`coalesce(salary_max, salary_min) >= ${filters.salaryMin}`);
    // Валюты не конвертируем: без явной валюты считаем, что зарплата в рублях.
    parts.push(Prisma.sql`salary_currency = ${filters.currency ?? 'RUB'}`);
  } else if (filters.currency) {
    parts.push(Prisma.sql`salary_currency = ${filters.currency}`);
  }

  if (filters.days !== null) {
    parts.push(Prisma.sql`published_at >= now() - make_interval(days => ${filters.days}::int)`);
  }

  if (filters.professionIds.length > 0) {
    parts.push(Prisma.sql`profession_id = ANY(${filters.professionIds}::text[])`);
  }

  if (filters.industryIds.length > 0) {
    parts.push(Prisma.sql`industry_id = ANY(${filters.industryIds}::text[])`);
  }

  if (filters.countries.length > 0) {
    // Вакансии без страны (внутренние, старые записи) не скрываем.
    parts.push(Prisma.sql`(country_code = ANY(${filters.countries}::text[]) OR country_code IS NULL)`);
  } else if (filters.country !== null) {
    parts.push(Prisma.sql`(country_code = ${filters.country} OR country_code IS NULL)`);
  }

  return Prisma.join(parts, ' AND ');
}

export function buildSearchOrder(filters: SearchFilters): Prisma.Sql {
  if (filters.sort === 'salary') {
    return Prisma.raw(
      "ORDER BY (salary_currency = 'RUB') DESC, greatest(coalesce(salary_max, salary_min), 0) DESC, published_at DESC NULLS LAST, id ASC",
    );
  }

  if (filters.sort === 'date') {
    return Prisma.raw('ORDER BY published_at DESC NULLS LAST, id ASC');
  }

  if (filters.q.length === 0) {
    // Без запроса «релевантность» не определена — показываем свежие.
    return Prisma.raw('ORDER BY published_at DESC NULLS LAST, id ASC');
  }

  return Prisma.sql`ORDER BY ts_rank(${SEARCH_DOCUMENT}, plainto_tsquery('russian', ${filters.q})) DESC, published_at DESC NULLS LAST, id ASC`;
}

export function parseOffset(cursor: string | undefined): number {
  if (!cursor) {
    return 0;
  }
  const value = Number(cursor);
  return Number.isInteger(value) && value >= 0 && value <= 10_000 ? value : 0;
}
