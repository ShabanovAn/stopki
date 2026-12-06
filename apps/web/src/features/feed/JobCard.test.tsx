import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { JobCard as JobCardData } from '@stopki/shared';
import { JobCard } from './JobCard';

const job: JobCardData = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Frontend Developer',
  company: 'TechNova',
  description: 'Интерфейсы на React и TypeScript, дизайн-система, производительность.',
  salaryMin: 250000,
  salaryMax: 320000,
  salaryCurrency: 'RUB',
  isSalaryNegotiable: false,
  city: 'Москва',
  workMode: 'remote',
  employmentType: 'full_time',
  experienceLevel: 'senior',
  skills: ['React', 'TypeScript', 'CSS', 'Next.js', 'Redux'],
  publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  sourceName: 'Демо-источник',
  matchScore: 89,
  matchReasons: ['Совпадают навыки: React, TypeScript', 'Удалённый формат'],
  verified: false,
  isDemo: true,
};

describe('JobCard', () => {
  it('показывает компанию, зарплату, скор и причины совпадения', () => {
    render(<JobCard job={job} />);

    expect(screen.getByText('TechNova')).toBeInTheDocument();
    expect(screen.getByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('250 000 – 320 000 ₽')).toBeInTheDocument();
    expect(screen.getByText('89%')).toBeInTheDocument();
    expect(screen.getByText(/Совпадают навыки/)).toBeInTheDocument();
    expect(screen.getByText('демо')).toBeInTheDocument();
  });

  it('не показывает больше четырёх навыков', () => {
    render(<JobCard job={job} />);

    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.queryByText('Redux')).not.toBeInTheDocument();
  });

  it('пишет «по договорённости», если зарплата не указана', () => {
    render(<JobCard job={{ ...job, salaryMin: null, salaryMax: null, isSalaryNegotiable: true }} />);

    expect(screen.getByText('Зарплата по договорённости')).toBeInTheDocument();
  });

  it('показывает относительное время публикации', () => {
    render(<JobCard job={job} />);

    expect(screen.getByText('2 ч назад')).toBeInTheDocument();
  });
});

