import { z } from 'zod';
import { currencies, employmentTypes, experienceLevels, workModes } from './domain';
import { jobCardSchema } from './feed';

export const searchSorts = ['relevance', 'date', 'salary'] as const;
export const publishedRanges = ['day', 'week', 'month', 'all'] as const;
export type SearchSort = (typeof searchSorts)[number];

/** Параметры запроса в том виде, как они приходят строкой в query string. */
export const searchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  city: z.string().trim().max(100).optional(),
  workModes: z.string().optional(),
  employmentTypes: z.string().optional(),
  experienceLevels: z.string().optional(),
  salaryMin: z.coerce.number().int().min(0).max(100_000_000).optional(),
  currency: z.enum(currencies).optional(),
  days: z.coerce.number().int().min(1).max(365).optional(),
  country: z.string().length(2).toUpperCase().optional(),
  countries: z.string().optional(),
  professions: z.string().optional(),
  industries: z.string().optional(),
  published: z.enum(publishedRanges).optional(),
  sort: z.enum(searchSorts).default('relevance'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().optional(),
});

export type SearchQuery = z.infer<typeof searchQuerySchema>;

export interface SearchFilters {
  q: string;
  city: string | null;
  workModes: Array<(typeof workModes)[number]>;
  employmentTypes: Array<(typeof employmentTypes)[number]>;
  experienceLevels: Array<(typeof experienceLevels)[number]>;
  salaryMin: number | null;
  currency: string | null;
  days: number | null;
  country: string | null;
  countries: string[];
  professionIds: string[];
  industryIds: string[];
  sort: SearchSort;
}

export const searchResponseSchema = z.object({
  items: z.array(jobCardSchema),
  total: z.number().int(),
  nextCursor: z.string().nullable(),
});

export type SearchResponse = z.infer<typeof searchResponseSchema>;

export function parseCsvList(value: string | undefined, allowed: readonly string[]): string[] {
  if (!value) {
    return [];
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => allowed.includes(item));
}

export function toSearchFilters(query: SearchQuery): SearchFilters {
  const legacies = query.country ? [query.country] : [];
  const countries = [...legacies, ...splitList(query.countries)];
  const publishedDays: Record<string, number | null> = { day: 1, week: 7, month: 30, all: null };
  const days: number | null =
    query.published !== undefined
      ? (publishedDays[query.published] ?? null)
      : (query.days ?? null);

  return {
    q: query.q ?? '',
    city: query.city ?? null,
    workModes: parseCsvList(query.workModes, workModes) as SearchFilters['workModes'],
    employmentTypes: parseCsvList(
      query.employmentTypes,
      employmentTypes,
    ) as SearchFilters['employmentTypes'],
    experienceLevels: parseCsvList(
      query.experienceLevels,
      experienceLevels,
    ) as SearchFilters['experienceLevels'],
    salaryMin: query.salaryMin ?? null,
    currency: query.currency ?? null,
    days,
    country: countries[0] ?? null,
    countries,
    professionIds: splitList(query.professions),
    industryIds: splitList(query.industries),
    sort: query.sort,
  };
}

function splitList(value: string | undefined): string[] {
  if (!value) {
    return [];
  }
  return [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))];
}

