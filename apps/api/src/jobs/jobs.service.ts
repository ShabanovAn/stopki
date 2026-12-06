import { Injectable, NotFoundException } from '@nestjs/common';
import type { JobDetail } from '@stopki/shared';
import { PrismaService } from '../prisma/prisma.module';
import { toJobCard, toMatchProfile } from '../feed/job-card.mapper';
import { toApplicationState } from '../applications/applications.service';

@Injectable()
export class JobsService {
  constructor(private readonly prisma: PrismaService) {}

  async detail(userId: string, jobId: string): Promise<JobDetail> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { sources: { include: { source: { select: { name: true } } } } },
    });

    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    const [profile, favorite, application, applicationsCount] = await Promise.all([
      this.prisma.profile.findUnique({ where: { userId } }),
      this.prisma.favorite.findUnique({ where: { userId_jobId: { userId, jobId } } }),
      this.prisma.application.findFirst({
        where: { userId, jobId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.application.count({ where: { jobId } }),
    ]);

    const card = toJobCard(job, profile ? toMatchProfile(profile) : null);
    const primary = job.sources.find((source) => source.isPrimary) ?? job.sources[0];

    return {
      ...card,
      ownerType: job.ownerType,
      status: job.status,
      sourceUrl: primary?.url ?? null,
      sourcePublishedAt: job.publishedAt?.toISOString() ?? null,
      lastCheckedAt: job.lastCheckedAt?.toISOString() ?? null,
      firstSeenAt: job.firstSeenAt.toISOString(),
      isFavorite: favorite !== null,
      favoriteNote: favorite?.note ?? null,
      application: application ? toApplicationState(application) : null,
      premium: job.premium,
      applicationsCount,
      contactTelegram: job.ownerType === 'platform' ? job.contactTelegram : null,
      contactEmail: job.ownerType === 'platform' ? job.contactEmail : null,
    };
  }

  async verify(
    jobId: string,
  ): Promise<{ verified: boolean; httpStatus: number | null; outcome: 'verified' | 'failed' | 'unknown' }> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { sources: { orderBy: { isPrimary: 'desc' } } },
    });

    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    let verified = job.ownerType === 'platform';
    let httpStatus: number | null = null;
    let outcome: 'verified' | 'failed' | 'unknown' = verified ? 'verified' : 'unknown';

    const url = job.sources[0]?.url ?? null;
    if (!verified && url) {
      try {
        let response = await fetch(url, {
          method: 'HEAD',
          redirect: 'follow',
          signal: AbortSignal.timeout(6_000),
          headers: { 'User-Agent': 'Stopki/0.1 (link check)' },
        });

        if (response.status === 405 || response.status === 403) {
          response = await fetch(url, {
            method: 'GET',
            redirect: 'follow',
            signal: AbortSignal.timeout(6_000),
            headers: { 'User-Agent': 'Stopki/0.1 (link check)' },
          });
        }

        httpStatus = response.status;
        // 401/403/429/460 — источники блокируют ботов; это не доказывает, что ссылка битая.
        const blocked = [401, 403, 405, 429, 460];
        if (blocked.includes(response.status)) {
          outcome = 'unknown';
          verified = job.verified;
        } else if (response.status < 400) {
          outcome = 'verified';
          verified = true;
        } else {
          outcome = 'failed';
          verified = false;
        }
      } catch {
        outcome = 'failed';
        verified = false;
      }
    }

    const updated = await this.prisma.job.update({
      where: { id: jobId },
      data: { verified, lastCheckedAt: new Date() },
    });

    return { verified: updated.verified, httpStatus, outcome };
  }

  async recordView(userId: string, jobId: string): Promise<{ ok: true }> {
    const job = await this.prisma.job.findUnique({ where: { id: jobId }, select: { id: true } });

    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    await this.prisma.$transaction([
      this.prisma.userJobSignal.deleteMany({ where: { userId, jobId, kind: 'view' } }),
      this.prisma.userJobSignal.create({ data: { userId, jobId, kind: 'view' } }),
    ]);

    return { ok: true };
  }
}

