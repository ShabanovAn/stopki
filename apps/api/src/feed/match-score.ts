import type { WorkMode } from '@prisma/client';

export interface MatchProfile {
  desiredTitles: string[];
  skills: string[];
  city: string | null;
  workModes: WorkMode[];
  salaryMin: number | null;
  salaryCurrency: string;
}

export interface MatchJob {
  title: string;
  skills: string[];
  city: string | null;
  workMode: WorkMode | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  isSalaryNegotiable: boolean;
}

export interface MatchResult {
  score: number;
  reasons: string[];
}

const WEIGHTS = {
  skills: 0.45,
  title: 0.2,
  workMode: 0.15,
  location: 0.1,
  salary: 0.1,
} as const;

const normalize = (value: string): string => value.trim().toLowerCase();

function uniqueNormalized(values: string[]): string[] {
  return [...new Set(values.map(normalize).filter(Boolean))];
}

function skillsRatio(jobSkills: string[], profileSkills: string[]): { ratio: number; matched: string[] } {
  const job = uniqueNormalized(jobSkills);
  // Навыки в профиле необязательны: без них не штрафуем вакансию, а даём нейтральную оценку.
  if (profileSkills.length === 0) {
    return { ratio: 0.5, matched: [] };
  }
  const profile = new Set(uniqueNormalized(profileSkills));
  if (job.length === 0) {
    return { ratio: 0.5, matched: [] };
  }

  // Возвращаем навыки в исходном написании вакансии, а сравниваем нормализованно.
  const matched = jobSkills.filter((skill) => profile.has(normalize(skill)));
  const uniqueMatched = [...new Set(matched)];
  // Оцениваем покрытие требований, но не штрафуем за длинный список навыков в вакансии.
  const denominator = Math.min(job.length, 5);
  return { ratio: Math.min(1, uniqueMatched.length / denominator), matched: uniqueMatched };
}

const GENERIC_TITLE_TOKENS = new Set([
  'developer',
  'engineer',
  'manager',
  'designer',
  'analyst',
  'specialist',
  'senior',
  'junior',
  'middle',
  'lead',
  'head',
  'product',
  'team',
  'разработчик',
  'инженер',
  'менеджер',
  'специалист',
  'аналитик',
  'дизайнер',
  'старший',
  'младший',
  'ведущий',
]);

function titleMatches(jobTitle: string, desiredTitles: string[]): boolean {
  const title = normalize(jobTitle);
  return desiredTitles.some((desired) =>
    desired
      .split(/[^a-zа-я0-9+#.]+/i)
      .map(normalize)
      .filter((token) => token.length >= 3 && !GENERIC_TITLE_TOKENS.has(token))
      .some((token) => title.includes(token)),
  );
}

function workModeScore(job: MatchJob, profile: MatchProfile): number {
  if (!job.workMode) {
    return 0.5;
  }
  return profile.workModes.includes(job.workMode) ? 1 : 0;
}

function locationScore(job: MatchJob, profile: MatchProfile): number {
  if (job.workMode === 'remote') {
    return 1;
  }
  if (!job.city || !profile.city) {
    return 0.4;
  }
  return normalize(job.city) === normalize(profile.city) ? 1 : 0.2;
}

function salaryScore(job: MatchJob, profile: MatchProfile): number {
  if (job.isSalaryNegotiable || profile.salaryMin === null) {
    return 0.6;
  }
  if (job.salaryCurrency && job.salaryCurrency !== profile.salaryCurrency) {
    return 0.4;
  }
  if (job.salaryMax === null || job.salaryMin === null) {
    return 0.5;
  }
  if (job.salaryMax >= profile.salaryMin) {
    return 1;
  }
  if (job.salaryMin >= profile.salaryMin * 0.8) {
    return 0.7;
  }
  return 0;
}

/**
 * Детерминированный скор соответствия (v1). Без AI: одинаковый вход всегда даёт
 * одинаковый результат, а причины можно показать пользователю.
 */
export function computeMatchScore(job: MatchJob, profile: MatchProfile): MatchResult {
  const skills = skillsRatio(job.skills, profile.skills);
  const title = titleMatches(job.title, profile.desiredTitles) ? 1 : 0;
  const workMode = workModeScore(job, profile);
  const location = locationScore(job, profile);
  const salary = salaryScore(job, profile);

  const raw =
    skills.ratio * WEIGHTS.skills +
    title * WEIGHTS.title +
    workMode * WEIGHTS.workMode +
    location * WEIGHTS.location +
    salary * WEIGHTS.salary;

  const reasons: string[] = [];

  if (skills.ratio >= 0.7 && skills.matched.length > 0) {
    const top = skills.matched.slice(0, 3).join(', ');
    reasons.push(`Совпадают навыки: ${top}`);
  }
  if (title === 1) {
    reasons.push('Должность из вашего списка');
  }
  if (workMode === 1 && job.workMode === 'remote') {
    reasons.push('Удалённый формат');
  } else if (workMode === 1 && job.workMode) {
    reasons.push('Подходит формат работы');
  }
  if (location === 1 && job.city && job.workMode !== 'remote') {
    reasons.push(`Город совпадает: ${job.city}`);
  }
  if (salary === 1) {
    reasons.push('Зарплата не ниже ожиданий');
  }

  return {
    score: Math.round(Math.min(1, Math.max(0, raw)) * 100),
    reasons,
  };
}
