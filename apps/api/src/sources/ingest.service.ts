import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { ClassificationService, type ClassificationResult } from '../classification/classification.service';
import type { Connector, NormalizedVacancy } from './connector.types';

export const CONNECTORS = Symbol('CONNECTORS');

export interface IngestStats {
  fetched: number;
  created: number;
  updated: number;
  merged: number;
  errors: number;
}

export interface IngestResult {
  runId: string;
  dryRun: boolean;
  stats: IngestStats;
}

const DEFAULT_PER_PAGE = 50;

@Injectable()
export class IngestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly classification: ClassificationService,
    @Inject(CONNECTORS) private readonly connectors: Map<string, Connector>,
  ) {}

  async run(sourceId: string, options: { dryRun?: boolean } = {}): Promise<IngestResult> {
    const source = await this.prisma.source.findUnique({ where: { id: sourceId } });

    if (!source) {
      throw new NotFoundException({ code: 'SOURCE_NOT_FOUND', message: 'Источник не найден' });
    }

    if (source.status === 'paused' || source.status === 'retired') {
      throw new BadRequestException({
        code: 'SOURCE_INACTIVE',
        message: 'Источник на паузе или выведен из эксплуатации',
      });
    }

    const connector =
      this.connectors.get(source.slug) ??
      (source.kind === 'telegram' ? this.connectors.get('telegram') : undefined) ??
      findConnectorByHost(this.connectors, source.url);
    if (!connector) {
      throw new BadRequestException({
        code: 'NO_CONNECTOR',
        message: `Для источника «${source.name}» коннектор ещё не реализован`,
      });
    }

    const dryRun = options.dryRun === true;
    const run = await this.prisma.sourceRun.create({ data: { sourceId, dryRun } });
    const stats: IngestStats = { fetched: 0, created: 0, updated: 0, merged: 0, errors: 0 };

    try {
      const page = await connector.fetchPage(
        { cursor: readCursor(source.cursor), perPage: DEFAULT_PER_PAGE },
        { url: source.url, config: source.config },
      );
      stats.fetched = page.records.length;

      for (const record of page.records) {
        try {
          if (!dryRun) {
            await this.prisma.rawRecord.upsert({
              where: { sourceId_externalId: { sourceId, externalId: record.externalId } },
              create: {
                sourceId,
                externalId: record.externalId,
                payload: record.payload as Prisma.InputJsonValue,
                rawText: record.rawText ?? null,
                httpStatus: page.httpStatus ?? null,
                contentHash: hashPayload(record.payload),
                runId: run.id,
              },
              update: {
                payload: record.payload as Prisma.InputJsonValue,
                rawText: record.rawText ?? null,
                httpStatus: page.httpStatus ?? null,
                contentHash: hashPayload(record.payload),
                fetchedAt: new Date(),
                runId: run.id,
              },
            });
          }

          const normalized = connector.normalize(record);
          if (dryRun) {
            continue;
          }

          const classification = await this.classification.classify({
            sourceSlug: source.slug,
            sourceCategory: normalized.sourceCategory ?? null,
            title: normalized.title,
            description: normalized.description,
            companyName: normalized.companyName,
          });

          const outcome = await this.persistVacancy(
            source.id,
            source.trustScore,
            source.premium,
            normalized,
            classification,
          );
          stats[outcome] += 1;
        } catch {
          stats.errors += 1;
        }
      }

      if (dryRun) {
        await this.prisma.sourceRun.update({
          where: { id: run.id },
          data: { status: 'dry_run', stats: stats as unknown as Prisma.InputJsonObject, finishedAt: new Date() },
        });
        return { runId: run.id, dryRun, stats };
      }

      await this.prisma.$transaction([
        this.prisma.source.update({
          where: { id: sourceId },
          data: {
            cursor: page.nextCursor ? { page: page.nextCursor } : Prisma.DbNull,
            lastSuccessAt: new Date(),
            lastError: null,
            consecutiveFailures: 0,
            status: source.status === 'degraded' ? 'active' : source.status,
          },
        }),
        this.prisma.sourceRun.update({
          where: { id: run.id },
          data: { status: 'ok', stats: stats as unknown as Prisma.InputJsonObject, finishedAt: new Date() },
        }),
      ]);

      await this.refreshFreshness();

      return { runId: run.id, dryRun, stats };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'неизвестная ошибка';
      const failures = source.consecutiveFailures + 1;

      await this.prisma.$transaction([
        this.prisma.sourceRun.update({
          where: { id: run.id },
          data: { status: 'failed', error: message, stats: stats as unknown as Prisma.InputJsonObject, finishedAt: new Date() },
        }),
        this.prisma.source.update({
          where: { id: sourceId },
          data: {
            lastError: message,
            lastErrorAt: new Date(),
            consecutiveFailures: failures,
            status: failures >= 3 ? 'degraded' : source.status,
          },
        }),
      ]);

      throw error;
    }
  }

  /** Помечает давно не подтверждённые вакансии устаревшими, а совсем старые — закрытыми. */
  async refreshFreshness(): Promise<{ markedStale: number; markedClosed: number }> {
    const now = Date.now();
    const staleBefore = new Date(now - 14 * 24 * 60 * 60 * 1000);
    const closedBefore = new Date(now - 30 * 24 * 60 * 60 * 1000);

    const stale = await this.prisma.job.updateMany({
      where: { status: 'active', dataOrigin: 'live', lastSeenAt: { lt: staleBefore } },
      data: { status: 'stale' },
    });

    const closed = await this.prisma.job.updateMany({
      where: { status: 'stale', lastSeenAt: { lt: closedBefore } },
      data: { status: 'closed' },
    });

    return { markedStale: stale.count, markedClosed: closed.count };
  }

  private async persistVacancy(
    sourceId: string,
    trustScore: Prisma.Decimal | number,
    premium: boolean,
    vacancy: NormalizedVacancy,
    classification: ClassificationResult | null,
  ): Promise<'created' | 'updated' | 'merged'> {
    const fields = {
      title: vacancy.title,
      titleNormalized: vacancy.titleNormalized,
      companyName: vacancy.companyName,
      description: vacancy.description,
      salaryMin: vacancy.salaryMin,
      salaryMax: vacancy.salaryMax,
      salaryCurrency: vacancy.salaryCurrency,
      locationCity: vacancy.locationCity,
      countryCode: vacancy.countryCode,
      workMode: vacancy.workMode,
      employmentType: vacancy.employmentType,
      experienceLevel: vacancy.experienceLevel,
      skills: vacancy.skills,
      publishedAt: vacancy.publishedAt,
      contentHash: vacancy.contentHash,
      professionId: classification?.professionId ?? null,
      industryId: classification?.industryId ?? null,
      professionConfidence: classification?.professionConfidence ?? null,
      industryConfidence: classification?.industryConfidence ?? null,
      classificationSource: classification?.source ?? null,
      lastSeenAt: new Date(),
      lastCheckedAt: new Date(),
    };

    const existing = await this.prisma.jobSource.findUnique({
      where: { sourceId_externalId: { sourceId, externalId: vacancy.externalId } },
      include: { job: { select: { classificationSource: true } } },
    });

    if (existing) {
      // Ручную классификацию модератора повторный ingest не перезаписывает.
      const keepManual = existing.job.classificationSource === 'manual';
      const updateFields = keepManual
        ? {
            ...fields,
            professionId: undefined,
            industryId: undefined,
            professionConfidence: undefined,
            industryConfidence: undefined,
            classificationSource: undefined,
          }
        : fields;

      await this.prisma.$transaction([
        this.prisma.job.update({ where: { id: existing.jobId }, data: updateFields }),
        this.prisma.jobSource.update({
          where: { id: existing.id },
          data: { url: vacancy.url, lastSeenAt: new Date() },
        }),
      ]);
      return 'updated';
    }

    // Точная дедупликация между источниками: тот же контент — прикрепляем к найденной вакансии.
    const duplicate = await this.prisma.job.findFirst({
      where: {
        contentHash: vacancy.contentHash,
        status: 'active',
        sources: { none: { sourceId } },
      },
      select: { id: true },
    });

    if (duplicate) {
      await this.prisma.$transaction([
        this.prisma.jobSource.create({
          data: {
            jobId: duplicate.id,
            sourceId,
            externalId: vacancy.externalId,
            url: vacancy.url,
            publishedAt: vacancy.publishedAt,
            isPrimary: false,
          },
        }),
        this.prisma.job.update({ where: { id: duplicate.id }, data: { lastSeenAt: new Date() } }),
      ]);
      return 'merged';
    }

    await this.prisma.job.create({
      data: {
        ownerType: 'external',
        ...fields,
        status: 'active',
        qualityScore: trustScore,
        premium,
        dataOrigin: 'live',
        sources: {
          create: {
            sourceId,
            externalId: vacancy.externalId,
            url: vacancy.url,
            isPrimary: true,
            publishedAt: vacancy.publishedAt,
          },
        },
      },
    });

    return 'created';
  }
}

function findConnectorByHost(connectors: Map<string, Connector>, url: string | null): Connector | null {
  if (!url) {
    return null;
  }

  try {
    const host = new URL(url).host;
    for (const connector of new Set(connectors.values())) {
      if (connector.hosts.includes(host)) {
        return connector;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function readCursor(cursor: Prisma.JsonValue | null): string | null {
  if (cursor && typeof cursor === 'object' && !Array.isArray(cursor) && 'page' in cursor) {
    const value = (cursor as { page?: unknown }).page;
    return typeof value === 'string' ? value : null;
  }
  return null;
}

function hashPayload(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

