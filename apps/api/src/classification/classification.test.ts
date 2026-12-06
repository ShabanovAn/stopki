import { describe, expect, it, vi } from 'vitest';
import { classifyByRules } from './classification.rules';
import { ClassificationService } from './classification.service';
import type { PrismaService } from '../prisma/prisma.module';
import { parseEnv } from '../config/env';

const env = parseEnv({
  APP_ENV: 'test',
  DATABASE_URL: 'postgresql://stopki:stopki@127.0.0.1:55432/stopki',
  REDIS_URL: 'redis://127.0.0.1:56379',
  JWT_SECRET: 'test-jwt-secret-with-at-least-32-symbols!',
});

describe('classifyByRules', () => {
  it('определяет Python Developer как IT', () => {
    const result = classifyByRules({ title: 'Python Developer', description: 'Разработка сервисов' });

    expect(result.professionId).toBe('it');
    expect(result.professionConfidence).toBeGreaterThanOrEqual(0.6);
  });

  it('определяет Figma и прототипирование как дизайн', () => {
    const result = classifyByRules({
      title: 'Дизайнер интерфейсов',
      description: 'Figma, прототипирование, UI-кит',
    });

    expect(result.professionId).toBe('design');
    expect(result.professionConfidence).toBeGreaterThanOrEqual(0.6);
  });

  it('определяет отрасль по названию компании', () => {
    const result = classifyByRules({
      title: 'Менеджер',
      description: 'Работа с клиентами',
      companyName: 'Клиника Здоровье',
    });

    expect(result.industryId).toBe('medicine');
  });

  it('возвращает null, если маркеров нет', () => {
    const result = classifyByRules({ title: 'Специалист', description: 'Общие обязанности' });

    expect(result.professionId).toBeNull();
    expect(result.industryId).toBeNull();
    expect(result.professionConfidence).toBe(0);
  });
});

describe('ClassificationService', () => {
  it('использует маппинг источника раньше правил', async () => {
    const prisma = {
      classificationMapping: {
        findUnique: vi.fn().mockResolvedValue({
          professionId: 'sales',
          industryId: 'ecommerce',
          confidence: 0.7,
        }),
      },
    } as unknown as PrismaService;

    const service = new ClassificationService(prisma, null, { ...env, aiClassificationEnabled: false });
    const result = await service.classify({
      sourceSlug: 'trudvsem',
      sourceCategory: 'Продажи, закупки, снабжение, торговля',
      title: 'Python Developer',
    });

    expect(result).toEqual(
      expect.objectContaining({ professionId: 'sales', industryId: 'ecommerce', source: 'trudvsem' }),
    );
  });

  it('падает на правила, если маппинга нет', async () => {
    const prisma = {
      classificationMapping: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;

    const service = new ClassificationService(prisma, null, { ...env, aiClassificationEnabled: false });
    const result = await service.classify({
      sourceSlug: 'telegram',
      title: 'React разработчик',
      description: 'TypeScript, frontend',
    });

    expect(result).toEqual(expect.objectContaining({ professionId: 'it', source: 'rules' }));
  });

  it('использует AI, если правила не дали уверенности', async () => {
    const prisma = {
      classificationMapping: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const provider = {
      name: 'test',
      model: 'test-1',
      complete: vi.fn().mockResolvedValue({
        content: '{"profession":"it","industry":"it","confidence":0.9}',
        provider: 'test',
        model: 'test-1',
      }),
    };
    const service = new ClassificationService(prisma, provider, {
      ...env,
      aiClassificationEnabled: true,
    });

    const result = await service.classify({
      sourceSlug: 'telegram',
      title: 'Специалист',
      description: 'Общие обязанности без маркеров',
    });

    expect(result).toEqual(
      expect.objectContaining({ professionId: 'it', industryId: 'it', source: 'ai' }),
    );
  });

  it('игнорирует AI с уверенностью ниже 0.6', async () => {
    const prisma = {
      classificationMapping: { findUnique: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const provider = {
      name: 'test',
      model: 'test-1',
      complete: vi.fn().mockResolvedValue({
        content: '{"profession":"it","confidence":0.4}',
        provider: 'test',
        model: 'test-1',
      }),
    };
    const service = new ClassificationService(prisma, provider, {
      ...env,
      aiClassificationEnabled: true,
    });

    await expect(
      service.classify({ sourceSlug: 'telegram', title: 'Специалист' }),
    ).resolves.toBeNull();
  });
});
