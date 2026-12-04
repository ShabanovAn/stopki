import { BadRequestException, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { FeedResponse, JobCard } from '@stopki/shared';
import type { SignalKind } from '@prisma/client';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.module';
import { decodeCursor, encodeCursor, type FeedCursor } from './cursor';
import { toJobCard, toMatchProfile } from './job-card.mapper';

/** Сколько кандидатов достаём из БД, чтобы отсортировать по скору. */
const FEED_CANDIDATES = 200;

@Injectable()
export class FeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(userId: string, limit: number, rawCursor?: string): Promise<FeedResponse> {
    const profile = await this.prisma.profile.findUnique({ where: { userId } });

    if (!profile) {
      // Без предпочтений подборку не собираем: клиент отправляет на онбординг.
      return { items: [], total: 0, nextCursor: null };
    }

    const cursor = rawCursor ? decodeCursor(rawCursor) : null;
    if (rawCursor && !cursor) {
      throw new BadRequestException({ code: 'FEED_INVALID_CURSOR', message: 'Курсор ленты недействителен' });
    }

    const jobs = await this.prisma.job.findMany({
      where: {
        status: 'active',
        ...(this.env.demoMode ? {} : { dataOrigin: { not: 'demo' } }),
        // Решённые карточки не возвращаем: свайп вправо или влево убирает вакансию из стопки.
        signals: { none: { userId, kind: { in: ['save', 'skip'] } } },
      },
      include: {
        sources: { include: { source: { select: { name: true } } } },
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      take: FEED_CANDIDATES,
    });

    const matchProfile = toMatchProfile(profile);
    const ranked = jobs.map((job) => toJobCard(job, matchProfile)).sort(compareCards);
    const afterCursor = cursor ? ranked.filter((card) => isAfterCursor(card, cursor)) : ranked;
    const items = afterCursor.slice(0, limit);
    const last = items.at(-1);
    const nextCursor = afterCursor.length > items.length && last ? encodeCursor(toCursor(last)) : null;

    return { items, total: ranked.length, nextCursor };
  }

  async recordSignals(
    userId: string,
    signals: Array<{ jobId: string; kind: 'save' | 'skip' }>,
  ): Promise<{ recorded: number }> {
    const knownJobs = await this.prisma.job.findMany({
      where: { id: { in: signals.map((signal) => signal.jobId) } },
      select: { id: true },
    });
    const knownIds = new Set(knownJobs.map((job) => job.id));
    const valid = signals.filter((signal) => knownIds.has(signal.jobId));

    // Свайп вправо сохраняет в избранное — проверяем лимит тарифа заранее.
    const saveIds = [...new Set(valid.filter((signal) => signal.kind === 'save').map((signal) => signal.jobId))];
    if (saveIds.length > 0) {
      const existing = await this.prisma.favorite.findMany({
        where: { userId, jobId: { in: saveIds } },
        select: { jobId: true },
      });
      const existingIds = new Set(existing.map((favorite) => favorite.jobId));
      const newSaves = saveIds.filter((jobId) => !existingIds.has(jobId));

      if (newSaves.length > 0) {
        const view = await this.entitlements.get(userId);
        if (view.usage.favorites + newSaves.length > view.limits.favorites) {
          throw new ForbiddenException({
            code: 'PLAN_LIMIT_REACHED',
            message: `Лимит избранного на тарифе ${view.planName}: ${view.limits.favorites}`,
            details: { limit: view.limits.favorites, plan: view.plan },
          });
        }
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const signal of valid) {
        // Одно решающее действие на вакансию: новое решение заменяет предыдущее.
        await tx.userJobSignal.deleteMany({
          where: { userId, jobId: signal.jobId, kind: { in: ['save', 'skip'] } },
        });
        await tx.userJobSignal.create({
          data: { userId, jobId: signal.jobId, kind: signal.kind as SignalKind },
        });

        if (signal.kind === 'save') {
          await tx.favorite.upsert({
            where: { userId_jobId: { userId, jobId: signal.jobId } },
            create: { userId, jobId: signal.jobId },
            update: {},
          });
        } else {
          await tx.favorite.deleteMany({ where: { userId, jobId: signal.jobId } });
        }
      }
    });

    return { recorded: valid.length };
  }

  async undoSwipe(userId: string, jobId: string): Promise<{ ok: true }> {
    await this.prisma.$transaction([
      this.prisma.userJobSignal.deleteMany({
        where: { userId, jobId, kind: { in: ['save', 'skip'] } },
      }),
      this.prisma.favorite.deleteMany({ where: { userId, jobId } }),
    ]);

    return { ok: true };
  }
}

function compareCards(left: JobCard, right: JobCard): number {
  if (left.matchScore !== right.matchScore) {
    return right.matchScore - left.matchScore;
  }
  const leftDate = left.publishedAt ? Date.parse(left.publishedAt) : 0;
  const rightDate = right.publishedAt ? Date.parse(right.publishedAt) : 0;
  if (leftDate !== rightDate) {
    return rightDate - leftDate;
  }
  return left.id.localeCompare(right.id);
}

function isAfterCursor(card: JobCard, cursor: FeedCursor): boolean {
  if (card.matchScore !== cursor.score) {
    return card.matchScore < cursor.score;
  }
  const cardDate = card.publishedAt ? Date.parse(card.publishedAt) : 0;
  const cursorDate = cursor.publishedAt ? Date.parse(cursor.publishedAt) : 0;
  if (cardDate !== cursorDate) {
    return cardDate < cursorDate;
  }
  return card.id > cursor.id;
}

function toCursor(card: JobCard): FeedCursor {
  return { score: card.matchScore, publishedAt: card.publishedAt, id: card.id };
}


