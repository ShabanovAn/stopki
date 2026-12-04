import { createHash } from 'node:crypto';

/**
 * Точный ключ дедупликации: одинаковые вакансии из разных источников дают одинаковый хеш.
 * Нормализация убирает регистр, лишние пробелы и пунктуацию.
 */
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
