import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.module';
import { parseBody } from '../common/parse-body';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { IngestQueue } from './ingest.queue';
import { IngestService } from './ingest.service';

const runBody = z.object({
  dryRun: z.boolean().optional(),
  queue: z.boolean().optional(),
});

const sourceKind = z.enum(['api', 'rss', 'telegram', 'website', 'manual', 'partner']);

const createSourceBody = z.object({
  slug: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, 'Только строчные латинские буквы, цифры и дефис'),
  name: z.string().min(2).max(120),
  kind: sourceKind,
  url: z.url().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  trusted: z.boolean().default(false),
  premium: z.boolean().default(false),
  scheduleMinutes: z.number().int().min(15).max(1440).optional(),
  accessBasis: z.string().max(500).optional(),
});

const updateSourceBody = createSourceBody.partial().omit({ slug: true });

@Controller({ version: '1', path: 'admin' })
@UseGuards(AdminTokenGuard)
export class SourcesAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ingest: IngestService,
    private readonly queue: IngestQueue,
  ) {}

  @Get('sources')
  async list(@Query('status') status?: string) {
    const sources = await this.prisma.source.findMany({
      where: status ? { status: status as never } : undefined,
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { jobs: true } },
        runs: { orderBy: { startedAt: 'desc' }, take: 1 },
      },
    });

    return sources.map((source) => ({
      id: source.id,
      slug: source.slug,
      name: source.name,
      kind: source.kind,
      status: source.status,
      url: source.url,
      jobsCount: source._count.jobs,
      lastSuccessAt: source.lastSuccessAt?.toISOString() ?? null,
      lastErrorAt: source.lastErrorAt?.toISOString() ?? null,
      lastError: source.lastError,
      consecutiveFailures: source.consecutiveFailures,
      trusted: source.trusted,
      premium: source.premium,
      scheduleMinutes: source.scheduleMinutes,
      config: source.config,
      lastRun: source.runs[0]
        ? {
            status: source.runs[0].status,
            startedAt: source.runs[0].startedAt.toISOString(),
            stats: source.runs[0].stats,
          }
        : null,
    }));
  }

  @Get('sources/:id/runs')
  async runs(@Param('id') id: string) {
    const runs = await this.prisma.sourceRun.findMany({
      where: { sourceId: id },
      orderBy: { startedAt: 'desc' },
      take: 20,
    });

    return runs.map((run) => ({
      id: run.id,
      status: run.status,
      dryRun: run.dryRun,
      stats: run.stats,
      error: run.error,
      startedAt: run.startedAt.toISOString(),
      finishedAt: run.finishedAt?.toISOString() ?? null,
    }));
  }

  @Post('sources')
  async create(@Body() body: unknown) {
    const input = parseBody(createSourceBody, body);
    const existing = await this.prisma.source.findUnique({ where: { slug: input.slug } });
    if (existing) {
      throw new ConflictException({
        code: 'SOURCE_EXISTS',
        message: `Источник со slug «${input.slug}» уже есть`,
      });
    }

    const created = await this.prisma.source.create({
      data: {
        slug: input.slug,
        name: input.name,
        kind: input.kind,
        status: 'draft',
        url: input.url ?? null,
        accessBasis: input.accessBasis ?? null,
        config: (input.config ?? {}) as never,
        trusted: input.trusted,
        premium: input.premium,
        scheduleMinutes: input.scheduleMinutes ?? null,
      },
    });

    return { id: created.id, slug: created.slug, status: created.status };
  }

  @Patch('sources/:id')
  async update(@Param('id') id: string, @Body() body: unknown) {
    const input = parseBody(updateSourceBody, body);
    const existing = await this.prisma.source.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({ code: 'SOURCE_NOT_FOUND', message: 'Источник не найден' });
    }

    const updated = await this.prisma.source.update({
      where: { id },
      data: {
        name: input.name,
        kind: input.kind,
        url: input.url,
        accessBasis: input.accessBasis,
        config: (input.config ?? undefined) as never,
        trusted: input.trusted,
        premium: input.premium,
        scheduleMinutes: input.scheduleMinutes,
      },
    });

    return { id: updated.id, slug: updated.slug, status: updated.status };
  }

  @Post('sources/:id/run')
  async run(@Param('id') id: string, @Body() body: unknown) {
    const input = parseBody(runBody, body ?? {});

    if (input.queue) {
      const jobId = await this.queue.enqueue(id, input.dryRun === true);
      return { queued: true, jobId };
    }

    return this.ingest.run(id, { dryRun: input.dryRun });
  }

  @Post('sources/:id/pause')
  pause(@Param('id') id: string) {
    return this.setStatus(id, 'paused');
  }

  @Post('sources/:id/resume')
  resume(@Param('id') id: string) {
    return this.setStatus(id, 'active');
  }

  @Post('freshness')
  freshness() {
    return this.ingest.refreshFreshness();
  }

  private async setStatus(id: string, status: 'paused' | 'active') {
    const source = await this.prisma.source.findUnique({ where: { id }, select: { id: true } });
    if (!source) {
      throw new NotFoundException({ code: 'SOURCE_NOT_FOUND', message: 'Источник не найден' });
    }

    if (status === 'active') {
      const paused = await this.prisma.source.findUnique({ where: { id }, select: { status: true } });
      if (paused?.status === 'retired') {
        throw new ConflictException({ code: 'SOURCE_RETIRED', message: 'Источник выведен из эксплуатации' });
      }
    }

    const updated = await this.prisma.source.update({ where: { id }, data: { status } });
    return { id: updated.id, status: updated.status };
  }
}

