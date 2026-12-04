import { createHash } from 'node:crypto';
import type { EmploymentType, ExperienceLevel, WorkMode } from '@prisma/client';
import type { NormalizedVacancy } from '../connector.types';

/** Подмножество полей ответа api.hh.ru, которое нам нужно. */
export interface HhVacancy {
  id: string;
  name: string;
  alternate_url?: string;
  published_at?: string;
  archived?: boolean;
  employer?: { name?: string } | null;
  area?: { name?: string } | null;
  salary?: { from?: number | null; to?: number | null; currency?: string | null; gross?: boolean } | null;
  snippet?: { requirement?: string | null; responsibility?: string | null } | null;
  schedule?: { id?: string } | null;
  employment?: { id?: string } | null;
  experience?: { id?: string } | null;
  key_skills?: Array<{ name?: string }> | null;
}

const WORK_MODES: Record<string, WorkMode> = {
  remote: 'remote',
  flexible: 'hybrid',
  fullDay: 'office',
  shift: 'office',
  flyInFlyOut: 'office',
};

const EMPLOYMENT: Record<string, EmploymentType> = {
  full: 'full_time',
  part: 'part_time',
  project: 'contract',
  probation: 'internship',
};

const EXPERIENCE: Record<string, ExperienceLevel> = {
  noExperience: 'intern',
  between1And3: 'junior',
  between3And6: 'middle',
  moreThan6: 'senior',
};

/** Точный ключ дедупликации: одинаковые вакансии из разных источников дают одинаковый хеш. */
export function computeContentHash(input: {
  title: string;
  companyName: string;
  city: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  description: string;
}): string {
  const normalize = (value: string): string =>
    value
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[^\p{L}\p{N} ]/gu, '')
      .trim();

  const payload = [
    normalize(input.title),
    normalize(input.companyName),
    normalize(input.city ?? ''),
    input.salaryMin ?? '',
    input.salaryMax ?? '',
    normalize(input.description).slice(0, 800),
  ].join('|');

  return createHash('sha256').update(payload).digest('hex');
}

export function normalizeHhVacancy(vacancy: HhVacancy, fallbackUrl: string): NormalizedVacancy {
  const title = vacancy.name?.trim() || 'Без названия';
  const companyName = vacancy.employer?.name?.trim() || 'Компания не указана';
  const descriptionParts = [vacancy.snippet?.responsibility, vacancy.snippet?.requirement]
    .map((part) => (part ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const description = descriptionParts.join('\n\n');

  const city = vacancy.area?.name?.trim() || null;
  const salaryMin = typeof vacancy.salary?.from === 'number' ? vacancy.salary.from : null;
  const salaryMax = typeof vacancy.salary?.to === 'number' ? vacancy.salary.to : null;
  const salaryCurrency = vacancy.salary?.currency ?? null;

  const publishedAt = vacancy.published_at ? new Date(vacancy.published_at) : null;
  const url = vacancy.alternate_url ?? fallbackUrl;

  return {
    externalId: vacancy.id,
    url,
    title,
    titleNormalized: title.toLowerCase(),
    companyName,
    description,
    salaryMin,
    salaryMax,
    salaryCurrency: salaryCurrency ? salaryCurrency.toUpperCase() : null,
    locationCity: city,
    countryCode: null,
    workMode: vacancy.schedule?.id ? (WORK_MODES[vacancy.schedule.id] ?? null) : null,
    employmentType: vacancy.employment?.id ? (EMPLOYMENT[vacancy.employment.id] ?? null) : null,
    experienceLevel: vacancy.experience?.id ? (EXPERIENCE[vacancy.experience.id] ?? null) : null,
    skills: (vacancy.key_skills ?? []).map((skill) => skill.name ?? '').filter(Boolean),
    publishedAt,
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
