import type { EmploymentType, ExperienceLevel, WorkMode } from '@prisma/client';
import { computeContentHash } from '../../common/content-hash';
import type { NormalizedVacancy } from '../connector.types';

/** Подмножество полей ответа opendata.trudvsem.ru. */
export interface TrudvsemVacancy {
  id: string;
  'job-name'?: string;
  'date_modify'?: string;
  'creation-date'?: string;
  vac_url?: string;
  salary_min?: number | null;
  salary_max?: number | null;
  salary?: string | null;
  currency?: string | null;
  employment?: string | null;
  schedule?: string | null;
  duty?: string | null;
  requirements?: string | null;
  region?: { name?: string | null } | null;
  company?: { name?: string | null } | null;
  requirement?: { experience?: number | null } | null;
  addresses?: { address?: Array<{ location?: string | null }> } | null;
  skills?: string[] | null;
  category?: { specialisation?: string | null } | null;
}

function clean(value: string | null | undefined): string {
  return (value ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** «руб.» и другие подписи Трудвсема приводим к ISO-кодам. */
export function normalizeCurrency(currency: string | null | undefined): string | null {
  const value = clean(currency).toLowerCase();
  if (!value) {
    return null;
  }
  if (value.includes('руб') || value === 'rub' || value === 'rur') {
    return 'RUB';
  }
  if (value.includes('долл') || value === 'usd') {
    return 'USD';
  }
  if (value.includes('евро') || value === 'eur') {
    return 'EUR';
  }
  if (value.includes('тенге') || value === 'kzt') {
    return 'KZT';
  }
  return null;
}

export function normalizeWorkMode(schedule: string | null | undefined): WorkMode | null {
  const value = clean(schedule).toLowerCase();
  if (!value) {
    return null;
  }
  if (value.includes('удал') || value.includes('дистанц')) {
    return 'remote';
  }
  if (value.includes('гибк')) {
    return 'hybrid';
  }
  return 'office';
}

export function normalizeEmployment(employment: string | null | undefined): EmploymentType | null {
  const value = clean(employment).toLowerCase();
  if (!value) {
    return null;
  }
  if (value.includes('полная')) {
    return 'full_time';
  }
  if (value.includes('частичн') || value.includes('неполн')) {
    return 'part_time';
  }
  if (value.includes('проект') || value.includes('договор')) {
    return 'contract';
  }
  if (value.includes('стаж')) {
    return 'internship';
  }
  return null;
}

export function normalizeExperience(years: number | null | undefined): ExperienceLevel | null {
  if (typeof years !== 'number' || Number.isNaN(years) || years < 0) {
    return null;
  }
  if (years < 1) {
    return 'intern';
  }
  if (years < 2) {
    return 'junior';
  }
  if (years < 4) {
    return 'middle';
  }
  if (years < 7) {
    return 'senior';
  }
  return 'lead';
}

/** Разбирает дату вида `2026-12-04T13:39:59+0300` (без двоеточия в смещении). */
export function parseTrudvsemDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const normalized = value.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Сырой текст для сохранения и будущего LLM-извлечения. */
export function buildTrudvsemRawText(vacancy: TrudvsemVacancy): string {
  return [
    clean(vacancy['job-name']),
    clean(vacancy.company?.name),
    clean(vacancy.region?.name),
    clean(vacancy.salary),
    clean(vacancy.employment),
    clean(vacancy.schedule),
    clean(vacancy.duty),
    clean(vacancy.requirements),
    (vacancy.skills ?? []).map(clean).filter(Boolean).join(', '),
  ]
    .filter(Boolean)
    .join('\n');
}

export function normalizeTrudvsemVacancy(
  vacancy: TrudvsemVacancy,
  fallbackUrl: string,
): NormalizedVacancy {
  const title = clean(vacancy['job-name']) || 'Без названия';
  const companyName = clean(vacancy.company?.name) || 'Компания не указана';
  const description = [clean(vacancy.duty), clean(vacancy.requirements)].filter(Boolean).join('\n\n');
  const city = clean(vacancy.region?.name) || clean(vacancy.addresses?.address?.[0]?.location) || null;
  const salaryMin = typeof vacancy.salary_min === 'number' ? vacancy.salary_min : null;
  const salaryMax = typeof vacancy.salary_max === 'number' ? vacancy.salary_max : null;
  const skills = [...new Set((vacancy.skills ?? []).map(clean).filter(Boolean))];
  const publishedAt = parseTrudvsemDate(vacancy.date_modify) ?? parseTrudvsemDate(vacancy['creation-date']);
  const url = vacancy.vac_url?.trim() || fallbackUrl;

  return {
    externalId: vacancy.id,
    url,
    title,
    titleNormalized: title.toLowerCase(),
    companyName,
    description,
    salaryMin,
    salaryMax,
    salaryCurrency: normalizeCurrency(vacancy.currency),
    locationCity: city,
    countryCode: 'RU',
    workMode: normalizeWorkMode(vacancy.schedule),
    employmentType: normalizeEmployment(vacancy.employment),
    experienceLevel: normalizeExperience(vacancy.requirement?.experience),
    skills,
    publishedAt,
    sourceCategory: clean(vacancy.category?.specialisation) || null,
    contentHash: computeContentHash({
      title,
      companyName,
      city,
      salaryMin,
      salaryMax,
      description,
    }),
  };
}

