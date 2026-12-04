import { Controller, Get, Res, VERSION_NEUTRAL, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { PrismaService } from '../prisma/prisma.module';
import { MetricsService } from './metrics.service';

@Controller({ path: 'metrics', version: VERSION_NEUTRAL })
@UseGuards(AdminTokenGuard)
export class MetricsController {
  constructor(
    private readonly metrics: MetricsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async scrape(@Res() res: Response): Promise<void> {
    const [activeLive, activeDemo, sourcesActive, sourcesDegraded, users, applications] =
      await Promise.all([
        this.prisma.job.count({ where: { status: 'active', dataOrigin: 'live' } }),
        this.prisma.job.count({ where: { status: 'active', dataOrigin: 'demo' } }),
        this.prisma.source.count({ where: { status: 'active' } }),
        this.prisma.source.count({ where: { status: 'degraded' } }),
        this.prisma.user.count(),
        this.prisma.application.count(),
      ]);

    const body = this.metrics.render([
      { name: 'jobs_active', labels: { origin: 'live' }, value: activeLive },
      { name: 'jobs_active', labels: { origin: 'demo' }, value: activeDemo },
      { name: 'sources_active', value: sourcesActive },
      { name: 'sources_degraded', value: sourcesDegraded },
      { name: 'users_total', value: users },
      { name: 'applications_total', value: applications },
    ]);

    res
      .type('text/plain; version=0.0.4; charset=utf-8')
      .status(200)
      .send(body);
  }
}
