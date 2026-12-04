import type { Job } from '@prisma/client';
import { SYSTEM_RULES, type LlmMessage } from './provider.types';

const MAX_DESCRIPTION = 2_000;
const MAX_RESUME = 8_000;

function jobBlock(job: Pick<Job, 'title' | 'companyName' | 'description' | 'skills' | 'locationCity'>): string {
  return [
    `Вакансия: ${job.title}`,
    `Компания: ${job.companyName}`,
    job.locationCity ? `Город: ${job.locationCity}` : null,
    job.skills.length > 0 ? `Навыки: ${job.skills.join(', ')}` : null,
    `Описание: ${job.description.slice(0, MAX_DESCRIPTION)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildParseMessages(resumeText: string): LlmMessage[] {
  return [
    { role: 'system', content: SYSTEM_RULES },
    {
      role: 'user',
      content:
        'Разбери текст резюме. Верни строго JSON без пояснений:\n' +
        '{"summary": "краткое описание кандидата", "skills": ["..."], ' +
        '"experience": [{"company": "...", "role": "...", "period": "..."}], "education": ["..."]}\n' +
        'Используй только то, что есть в тексте. Пустые разделы оставь пустыми массивами.\n\n' +
        `РЕЗЮМЕ:\n${resumeText.slice(0, MAX_RESUME)}`,
    },
  ];
}

export function buildAdaptMessages(resumeText: string, job: Job): LlmMessage[] {
  return [
    { role: 'system', content: SYSTEM_RULES },
    {
      role: 'user',
      content:
        'Адаптируй резюме под вакансию: расставь акценты на релевантном опыте, убери лишнее, ' +
        'не добавляй новых фактов. Верни готовый текст резюме.\n\n' +
        `${jobBlock(job)}\n\nРЕЗЮМЕ:\n${resumeText.slice(0, MAX_RESUME)}`,
    },
  ];
}

export function buildCoverLetterMessages(job: Job, tone?: string): LlmMessage[] {
  return [
    { role: 'system', content: SYSTEM_RULES },
    {
      role: 'user',
      content:
        'Напиши короткое сопроводительное письмо (120–180 слов). ' +
        `Тон: ${tone ?? 'деловой, без пафоса'}.\n\n${jobBlock(job)}`,
    },
  ];
}
