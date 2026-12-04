import { describe, expect, it } from 'vitest';
import { computeMatchScore, type MatchJob, type MatchProfile } from './match-score';

const profile: MatchProfile = {
  desiredTitles: ['Frontend Developer', 'Frontend Engineer'],
  skills: ['React', 'TypeScript', 'CSS', 'Next.js'],
  city: 'Москва',
  workModes: ['remote', 'hybrid'],
  salaryMin: 200_000,
  salaryCurrency: 'RUB',
};

function job(overrides: Partial<MatchJob> = {}): MatchJob {
  return {
    title: 'Frontend Developer',
    skills: ['React', 'TypeScript'],
    city: 'Москва',
    workMode: 'remote',
    salaryMin: 250_000,
    salaryMax: 320_000,
    salaryCurrency: 'RUB',
    isSalaryNegotiable: false,
    ...overrides,
  };
}

describe('computeMatchScore', () => {
  it('даёт высокий скор при совпадении должности, навыков, формата и зарплаты', () => {
    const result = computeMatchScore(job(), profile);

    expect(result.score).toBeGreaterThanOrEqual(85);
    expect(result.reasons).toContain('Должность из вашего списка');
    expect(result.reasons).toContain('Удалённый формат');
    expect(result.reasons.some((reason) => reason.startsWith('Совпадают навыки'))).toBe(true);
  });

  it('даёт низкий скор при чужих навыках, офисе в другом городе и низкой зарплате', () => {
    const result = computeMatchScore(
      job({
        title: 'Java Developer',
        skills: ['Java', 'Spring Boot', 'Kafka'],
        city: 'Омск',
        workMode: 'office',
        salaryMin: 80_000,
        salaryMax: 120_000,
      }),
      profile,
    );

    expect(result.score).toBeLessThanOrEqual(20);
    expect(result.reasons).toHaveLength(0);
  });

  it('не штрафует за длинный список навыков в вакансии', () => {
    const result = computeMatchScore(
      job({ skills: ['React', 'TypeScript', 'CSS', 'Next.js', 'Redux', 'Sass', 'Jest'] }),
      profile,
    );

    expect(result.score).toBeGreaterThanOrEqual(85);
  });

  it('нейтрально оценивает вакансию без указанных навыков', () => {
    const strict = computeMatchScore(job({ skills: ['React', 'TypeScript'] }), profile);
    const empty = computeMatchScore(job({ skills: [] }), profile);

    expect(empty.score).toBeLessThan(strict.score);
    expect(empty.score).toBeGreaterThan(40);
  });

  it('снижает вклад зарплаты при другой валюте', () => {
    const rub = computeMatchScore(job(), profile);
    const kzt = computeMatchScore(job({ salaryCurrency: 'KZT' }), profile);

    expect(kzt.score).toBeLessThan(rub.score);
  });

  it('считает «по договорённости» нейтральной зарплатой', () => {
    const result = computeMatchScore(
      job({ isSalaryNegotiable: true, salaryMin: null, salaryMax: null }),
      profile,
    );

    expect(result.score).toBeGreaterThan(60);
    expect(result.reasons).not.toContain('Зарплата не ниже ожиданий');
  });

  it('учитывает совпадение города для офисной вакансии', () => {
    const moscow = computeMatchScore(job({ workMode: 'office', city: 'Москва' }), profile);
    const omsk = computeMatchScore(job({ workMode: 'office', city: 'Омск' }), profile);

    expect(moscow.score).toBeGreaterThan(omsk.score);
    expect(moscow.reasons).toContain('Город совпадает: Москва');
  });

  it('не штрафует вакансию, если в профиле нет навыков', () => {
    const result = computeMatchScore(job(), { ...profile, skills: [] });

    expect(result.score).toBeGreaterThanOrEqual(60);
  });

  it('возвращает целое число в диапазоне 0..100', () => {
    const result = computeMatchScore(job(), profile);

    expect(Number.isInteger(result.score)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});
