import { describe, expect, it } from 'vitest';
import { pickDigestJobs, scoreResumeMatch, type DigestJob } from './digest.matching';

const job: DigestJob = {
  id: '1',
  title: 'Frontend-разработчик',
  companyName: 'ТехНова',
  skills: ['React', 'TypeScript'],
  locationCity: 'Москва',
  salaryMin: 200000,
  salaryMax: 250000,
  salaryCurrency: 'RUB',
};

describe('scoreResumeMatch', () => {
  it('считает совпадения навыков и должности', () => {
    const score = scoreResumeMatch('Frontend-разработчик. React, TypeScript, Node.js.', job);
    expect(score).toBeGreaterThanOrEqual(4);
  });

  it('возвращает 0 без совпадений', () => {
    expect(scoreResumeMatch('Бухгалтер, 1С, налоги.', job)).toBe(0);
  });

  it('требует текст резюме', () => {
    expect(scoreResumeMatch('', job)).toBe(0);
  });
});

describe('pickDigestJobs', () => {
  it('сортирует по релевантности и ограничивает 3–5', () => {
    const jobs: DigestJob[] = [
      { ...job, id: '1', title: 'Бухгалтер', skills: ['1С'] },
      { ...job, id: '2', title: 'Frontend-разработчик', skills: ['React'] },
      { ...job, id: '3', title: 'React developer', skills: ['React', 'TypeScript'] },
      { ...job, id: '4', title: 'Менеджер', skills: [] },
    ];

    const picked = pickDigestJobs('Frontend-разработчик, React, TypeScript', jobs, 3);

    expect(picked).toHaveLength(2);
    expect(picked[0]?.id).toBe('3');
    expect(picked.every((item) => item.score > 0)).toBe(true);
  });
});
