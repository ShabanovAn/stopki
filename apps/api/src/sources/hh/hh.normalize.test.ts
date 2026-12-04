import { describe, expect, it } from 'vitest';
import { computeContentHash, normalizeHhVacancy, type HhVacancy } from './hh.normalize';

const vacancy: HhVacancy = {
  id: '42',
  name: 'Frontend-разработчик',
  alternate_url: 'https://hh.ru/vacancy/42',
  published_at: '2026-12-03T09:15:00+0300',
  employer: { name: 'TechNova' },
  area: { name: 'Москва' },
  salary: { from: 200000, to: 300000, currency: 'RUR' },
  snippet: {
    responsibility: '<b>Разработка</b> интерфейсов на React.',
    requirement: 'Опыт от 3 лет&nbsp;и знание TypeScript.',
  },
  schedule: { id: 'remote' },
  employment: { id: 'full' },
  experience: { id: 'between3And6' },
  key_skills: [{ name: 'React' }, { name: 'TypeScript' }],
};

describe('normalizeHhVacancy', () => {
  it('маппит поля вакансии hh.ru в общую модель', () => {
    const result = normalizeHhVacancy(vacancy, 'https://fallback');

    expect(result.externalId).toBe('42');
    expect(result.title).toBe('Frontend-разработчик');
    expect(result.companyName).toBe('TechNova');
    expect(result.salaryMin).toBe(200000);
    expect(result.salaryMax).toBe(300000);
    expect(result.salaryCurrency).toBe('RUR');
    expect(result.locationCity).toBe('Москва');
    expect(result.workMode).toBe('remote');
    expect(result.employmentType).toBe('full_time');
    expect(result.experienceLevel).toBe('middle');
    expect(result.skills).toEqual(['React', 'TypeScript']);
    expect(result.url).toBe('https://hh.ru/vacancy/42');
    expect(result.contentHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('вычищает html и сущности из описания', () => {
    const result = normalizeHhVacancy(vacancy, 'https://fallback');

    expect(result.description).not.toContain('<b>');
    expect(result.description).toContain('Разработка');
    expect(result.description).toContain('\n\n');
  });

  it('переживает отсутствие зарплаты, города и скиллов', () => {
    const result = normalizeHhVacancy(
      { id: '43', name: 'Дворник', employer: null, area: null, salary: null, snippet: null },
      'https://hh.ru/vacancy/43',
    );

    expect(result.salaryMin).toBeNull();
    expect(result.salaryMax).toBeNull();
    expect(result.locationCity).toBeNull();
    expect(result.workMode).toBeNull();
    expect(result.skills).toEqual([]);
    expect(result.companyName).toBe('Компания не указана');
    expect(result.url).toBe('https://hh.ru/vacancy/43');
  });

  it('не распознаёт неизвестные коды как формат работы', () => {
    const result = normalizeHhVacancy(
      { ...vacancy, schedule: { id: 'unknown' }, employment: { id: 'unknown' }, experience: { id: 'unknown' } },
      'https://fallback',
    );

    expect(result.workMode).toBeNull();
    expect(result.employmentType).toBeNull();
    expect(result.experienceLevel).toBeNull();
  });

  it('делает одинаковый хеш для вакансии в другом регистре и с теми же полями', () => {
    const first = computeContentHash({
      title: 'Frontend Developer',
      companyName: 'TechNova',
      city: 'Москва',
      salaryMin: 200000,
      salaryMax: 300000,
      description: 'React и TypeScript.',
    });
    const second = computeContentHash({
      title: 'frontend  developer',
      companyName: 'technova',
      city: 'москва',
      salaryMin: 200000,
      salaryMax: 300000,
      description: 'react и typescript',
    });

    expect(first).toBe(second);
  });

  it('различает вакансии с разной зарплатой', () => {
    const base = {
      title: 'Frontend Developer',
      companyName: 'TechNova',
      city: 'Москва',
      description: 'React',
    };

    expect(computeContentHash({ ...base, salaryMin: 100000, salaryMax: 200000 })).not.toBe(
      computeContentHash({ ...base, salaryMin: 200000, salaryMax: 300000 }),
    );
  });
});
