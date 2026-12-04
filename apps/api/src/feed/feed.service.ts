import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { FeedResponse, JobCard } from '@stopki/shared';
import type { Job, JobSource, SignalKind, Source } from '@prisma/client';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.module';
import { decodeCursor, encodeCursor, type FeedCursor } from './cursor';
import { computeMatchScore, type MatchProfile } from './match-score';

/** Сколько кандидатов достаём из БД, чтобы отсортировать по скору. */
const FEED_CANDIDATES = 200;

type JobWithSources = Job & {
  sources: Array<JobSource & { source: Pick<Source, 'name'> }>;
};

@Injectable()
export class FeedService {
  constructor(
    private readonly prisma: PrismaService,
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

    const matchProfile: MatchProfile = {
      desiredTitles: profile.desiredTitles,
      skills: profile.skills,
      city: profile.city,
      workModes: profile.workModes,
      salaryMin: profile.salaryMin,
      salaryCurrency: profile.salaryCurrency,
    };

    const ranked = jobs.map((job) => toCard(job, matchProfile)).sort(compareCards);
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

function toCard(job: JobWithSources, profile: MatchProfile): JobCard {
  const primary = job.sources.find((source) => source.isPrimary) ?? job.sources[0];
  const match = computeMatchScore(
    {
      title: job.title,
      skills: job.skills,
      city: job.locationCity,
      workMode: job.workMode,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      salaryCurrency: job.salaryCurrency,
      isSalaryNegotiable: job.isSalaryNegotiable,
    },
    profile,
  );

  return {
    id: job.id,
    title: job.title,
    company: job.companyName,
    description: job.description,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    isSalaryNegotiable: job.isSalaryNegotiable,
    city: job.locationCity,
    workMode: job.workMode,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    skills: job.skills,
    publishedAt: job.publishedAt?.toISOString() ?? null,
    sourceName: primary?.source.name ?? null,
    matchScore: match.score,
    matchReasons: match.reasons,
    isDemo: job.dataOrigin === 'demo',
  };
}
