import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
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

