import { describe, expect, it, vi } from 'vitest';
import type { Job } from '@prisma/client';
import { AiService } from './ai.service';
import { parseEnv } from '../config/env';
import type { PrismaService } from '../prisma/prisma.module';
import type { LlmProvider } from './provider.types';

const env = parseEnv({
  APP_ENV: 'test',
  DATABASE_URL: 'postgresql://stopki:stopki@127.0.0.1:55432/stopki',
  REDIS_URL: 'redis://127.0.0.1:56379',
  JWT_SECRET: 'test-jwt-secret-with-at-least-32-symbols!',
  AI_PROVIDER: 'mock',
});

const job = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Frontend Developer',
  companyName: 'TechNova',
  description: 'React и TypeScript',
  skills: ['React'],
  locationCity: 'Москва',
} as Job;

function makePrisma(overrides: { used?: number; job?: Job | null } = {}) {
  return {
    userEntitlement: {
      findUnique: vi.fn().mockResolvedValue({
        planCode: 'free',
        plan: { limits: { aiRequestsPerMonth: 10 } },
      }),
    },
    plan: { findUnique: vi.fn().mockResolvedValue({ limits: { aiRequestsPerMonth: 10 } }) },
    aiRun: {
      count: vi.fn().mockResolvedValue(overrides.used ?? 0),
      create: vi.fn().mockImplementation((args: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'run-1', ...args.data }),
      ),
    },
    job: {
      findUnique: vi.fn().mockResolvedValue(overrides.job === undefined ? job : overrides.job),
    },
  } as unknown as PrismaService;
}

const provider: LlmProvider = {
  name: 'test',
  model: 'test-1',
  complete: vi.fn().mockResolvedValue({
    content: '{"summary":"s","skills":["React"],"experience":[],"education":[]}',
    provider: 'test',
    model: 'test-1',
  }),
};

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({
    response: expect.objectContaining({ code }),
  });
}

describe('AiService', () => {
  it('возвращает 503, если провайдер не настроен', async () => {
    const service = new AiService(makePrisma(), null, { ...env, AI_PROVIDER: 'disabled' });

    await expectCode(service.parseResume('user-1', 'текст резюме '.repeat(10)), 'AI_DISABLED');
  });

  it('не вызывает провайдера, когда лимит исчерпан', async () => {
    const prisma = makePrisma({ used: 10 });
    const service = new AiService(prisma, provider, env);

    await expectCode(service.coverLetter('user-1', job.id), 'AI_LIMIT_REACHED');
    expect(provider.complete).not.toHaveBeenCalled();
  });

  it('разбирает резюме и сохраняет запуск', async () => {
    const prisma = makePrisma();
    const service = new AiService(prisma, provider, env);

    const draft = await service.parseResume('user-1', 'Резюме: React, TypeScript, 5 лет опыта');

    expect(draft.parsed?.skills).toEqual(['React']);
    expect(draft.runId).toBe('run-1');
    expect(prisma.aiRun.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'ok', tool: 'resume_parse' }) }),
    );
  });

  it('отдаёт 502 на невалидный JSON от модели', async () => {
    const badProvider: LlmProvider = {
      ...provider,
      complete: vi.fn().mockResolvedValue({ content: 'не json', provider: 'test', model: 'test-1' }),
    };
    const service = new AiService(makePrisma(), badProvider, env);

    await expectCode(service.parseResume('user-1', 'текст '.repeat(20)), 'AI_INVALID_OUTPUT');
  });

  it('не находит вакансию для письма', async () => {
    const service = new AiService(makePrisma({ job: null }), provider, env);

    await expectCode(service.coverLetter('user-1', job.id), 'JOB_NOT_FOUND');
  });

  it('считает использование и лимит тарифа', async () => {
    const service = new AiService(makePrisma({ used: 3 }), provider, env);

    await expect(service.usage('user-1')).resolves.toEqual({ used: 3, limit: 10, plan: 'free' });
  });
});
