import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.module';
import { EntitlementsService } from './entitlements.service';

const limits = {
  aiRequestsPerMonth: 10,
  favorites: 100,
  resumeVersions: 2,
  savedSearches: 3,
  advancedFilters: false,
};

function makePrisma(overrides: { favorites?: number; aiUsed?: number; versions?: number } = {}) {
  return {
    userEntitlement: {
      findUnique: vi.fn().mockResolvedValue({
        planCode: 'free',
        validUntil: null,
        plan: { name: 'Free', limits },
      }),
      upsert: vi.fn().mockResolvedValue({}),
    },
    plan: { findUnique: vi.fn().mockResolvedValue({ name: 'Free', limits }) },
    favorite: { count: vi.fn().mockResolvedValue(overrides.favorites ?? 0) },
    aiRun: { count: vi.fn().mockResolvedValue(overrides.aiUsed ?? 0) },
    resume: {
      findMany: vi
        .fn()
        .mockResolvedValue([{ _count: { versions: overrides.versions ?? 1 } }]),
    },
    resumeVersion: { count: vi.fn().mockResolvedValue(overrides.versions ?? 1) },
    user: { findUnique: vi.fn().mockResolvedValue({ id: 'user-1' }) },
  } as unknown as PrismaService;
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toMatchObject({
    response: expect.objectContaining({ code }),
  });
}

describe('EntitlementsService', () => {
  it('возвращает тариф, лимиты и использование', async () => {
    const service = new EntitlementsService(makePrisma({ favorites: 7, aiUsed: 3, versions: 1 }));

    const result = await service.get('user-1');

    expect(result.plan).toBe('free');
    expect(result.limits.favorites).toBe(100);
    expect(result.usage).toEqual({ aiUsed: 3, favorites: 7, resumeVersions: 1, savedSearches: 0 });
  });

  it('разрешает сохранить, пока лимит не достигнут', async () => {
    const service = new EntitlementsService(makePrisma({ favorites: 99 }));

    await expect(service.assertCanAddFavorite('user-1')).resolves.toBeUndefined();
  });

  it('запрещает сохранять сверх лимита избранного', async () => {
    const service = new EntitlementsService(makePrisma({ favorites: 100 }));

    await expectCode(service.assertCanAddFavorite('user-1'), 'PLAN_LIMIT_REACHED');
  });

  it('запрещает новую версию резюме сверх лимита', async () => {
    const service = new EntitlementsService(makePrisma({ versions: 2 }));

    await expectCode(service.assertCanAddResumeVersion('user-1', 'resume-1'), 'PLAN_LIMIT_REACHED');
  });

  it('падает с понятной ошибкой, если план не найден в БД', async () => {
    const prisma = makePrisma();
    (prisma.userEntitlement.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (prisma.plan.findUnique as unknown as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const service = new EntitlementsService(prisma);
    const result = await service.get('user-1');

    expect(result.limits).toEqual(limits);
    expect(result.planName).toBe('Free');
  });

  it('считает просроченный PRO обычным Free', async () => {
    const prisma = makePrisma();
    const findUnique = prisma.userEntitlement.findUnique as unknown as ReturnType<typeof vi.fn>;
    findUnique.mockResolvedValue({
      planCode: 'pro',
      validUntil: new Date(Date.now() - 86_400_000),
      plan: { name: 'PRO', limits: { ...limits, aiRequestsPerMonth: 500 } },
    });

    const service = new EntitlementsService(prisma);
    const result = await service.get('user-1');

    expect(result.plan).toBe('free');
    expect(result.limits.aiRequestsPerMonth).toBe(10);
    expect(result.validUntil).toBeNull();
  });

  it('выдаёт PRO через административный грант', async () => {
    const prisma = makePrisma();
    const service = new EntitlementsService(prisma);

    await service.grant('user-1', 'pro');

    expect(prisma.userEntitlement.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ planCode: 'pro', source: 'grant' }),
      }),
    );
  });
});
