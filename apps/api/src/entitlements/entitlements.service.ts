import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Entitlements, PlanLimits } from '@stopki/shared';
import type { PlanCode } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';

const FALLBACK_LIMITS: PlanLimits = {
  aiRequestsPerMonth: 10,
  favorites: 100,
  resumeVersions: 2,
  savedSearches: 3,
  advancedFilters: false,
};

function readLimits(raw: unknown): PlanLimits {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return FALLBACK_LIMITS;
  }

  const value = raw as Record<string, unknown>;
  const number = (key: keyof PlanLimits, fallback: number): number =>
    typeof value[key] === 'number' ? (value[key] as number) : fallback;

  return {
    aiRequestsPerMonth: number('aiRequestsPerMonth', FALLBACK_LIMITS.aiRequestsPerMonth),
    favorites: number('favorites', FALLBACK_LIMITS.favorites),
    resumeVersions: number('resumeVersions', FALLBACK_LIMITS.resumeVersions),
    savedSearches: number('savedSearches', FALLBACK_LIMITS.savedSearches),
    advancedFilters: value.advancedFilters === true,
  };
}

@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<Entitlements> {
    const entitlement = await this.prisma.userEntitlement.findUnique({
      where: { userId },
      include: { plan: true },
    });

    // Просроченный грант действует как Free: срок проверяется на каждом запросе.
    const isActive =
      entitlement !== null &&
      (entitlement.validUntil === null || entitlement.validUntil.getTime() > Date.now());

    const planCode: PlanCode = isActive ? entitlement.planCode : 'free';
    const plan = isActive
      ? entitlement.plan
      : ((await this.prisma.plan.findUnique({ where: { code: 'free' } })) ?? entitlement?.plan);
    const limits = readLimits(plan?.limits);

    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const [favorites, aiUsed, resumes] = await Promise.all([
      this.prisma.favorite.count({ where: { userId } }),
      this.prisma.aiRun.count({ where: { userId, status: 'ok', createdAt: { gte: monthStart } } }),
      this.prisma.resume.findMany({
        where: { userId },
        select: { _count: { select: { versions: true } } },
      }),
    ]);

    const resumeVersions = resumes.reduce((sum, resume) => sum + resume._count.versions, 0);

    return {
      plan: planCode,
      planName: plan?.name ?? (planCode === 'pro' ? 'PRO' : 'Free'),
      limits,
      usage: { aiUsed, favorites, resumeVersions, savedSearches: 0 },
      validUntil: isActive ? (entitlement.validUntil?.toISOString() ?? null) : null,
    };
  }

  async assertCanAddFavorite(userId: string): Promise<void> {
    const current = await this.get(userId);
    if (current.usage.favorites >= current.limits.favorites) {
      throw new ForbiddenException({
        code: 'PLAN_LIMIT_REACHED',
        message: `Лимит избранного на тарифе ${current.planName}: ${current.limits.favorites}`,
        details: { limit: current.limits.favorites, plan: current.plan },
      });
    }
  }

  async assertCanAddResumeVersion(userId: string, resumeId: string): Promise<void> {
    const current = await this.get(userId);
    const versions = await this.prisma.resumeVersion.count({ where: { resumeId } });

    if (versions >= current.limits.resumeVersions) {
      throw new ForbiddenException({
        code: 'PLAN_LIMIT_REACHED',
        message: `Лимит версий резюме на тарифе ${current.planName}: ${current.limits.resumeVersions}`,
        details: { limit: current.limits.resumeVersions, plan: current.plan },
      });
    }
  }

  async grant(userId: string, plan: PlanCode, validUntil?: Date): Promise<Entitlements> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'Пользователь не найден' });
    }

    await this.prisma.userEntitlement.upsert({
      where: { userId },
      create: { userId, planCode: plan, source: 'grant', validUntil: validUntil ?? null },
      update: { planCode: plan, source: 'grant', validUntil: validUntil ?? null },
    });

    return this.get(userId);
  }
}
