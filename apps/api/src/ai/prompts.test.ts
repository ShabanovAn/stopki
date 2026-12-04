import { describe, expect, it } from 'vitest';
import type { Job } from '@prisma/client';
import { buildAdaptMessages, buildCoverLetterMessages, buildParseMessages } from './prompts';

const job = {
  title: 'Frontend Developer',
  companyName: 'TechNova',
  description: 'Разработка интерфейсов на React и TypeScript.',
  skills: ['React', 'TypeScript'],
  locationCity: 'Москва',
} as Job;

describe('AI prompts', () => {
  it('просит строгий JSON при разборе резюме', () => {
    const messages = buildParseMessages('Опыт 5 лет, React, TypeScript');

    expect(messages[0]?.role).toBe('system');
    expect(messages[0]?.content).toContain('Не придумывай факты');
    expect(messages[1]?.content).toContain('строго JSON');
    expect(messages[1]?.content).toContain('React, TypeScript');
  });

  it('передаёт вакансию в адаптацию резюме', () => {
    const messages = buildAdaptMessages('Резюме кандидата', job);

    expect(messages[1]?.content).toContain('Frontend Developer');
    expect(messages[1]?.content).toContain('TechNova');
    expect(messages[1]?.content).toContain('не добавляй новых фактов');
  });

  it('учитывает тон сопроводительного письма', () => {
    const messages = buildCoverLetterMessages(job, 'дружелюбный');

    expect(messages[1]?.content).toContain('дружелюбный');
    expect(messages[1]?.content).toContain('120–180 слов');
  });

  it('не раздувает промпт длинным описанием', () => {
    const longJob = { ...job, description: 'а'.repeat(5000) } as Job;
    const messages = buildAdaptMessages('Резюме', longJob);

    expect(messages[1]?.content.length).toBeLessThan(6000);
  });
});
