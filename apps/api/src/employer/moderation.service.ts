import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  async queue() {
    const jobs = await this.prisma.job.findMany({
      where: { status: 'pending_moderation' },
      include: { company: { select: { name: true, verificationStatus: true } } },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    return {
      items: jobs.map((job) => ({
        id: job.id,
        title: job.title,
        company: job.company?.name ?? job.companyName,
        verificationStatus: job.company?.verificationStatus ?? 'unverified',
        city: job.locationCity,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        salaryCurrency: job.salaryCurrency,
        createdAt: job.createdAt.toISOString(),
      })),
      total: jobs.length,
    };
  }

  async approve(jobId: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }
    if (job.status !== 'pending_moderation') {
      throw new ConflictException({
        code: 'JOB_NOT_PENDING',
        message: `Вакансия в статусе ${job.status}, подтверждение не требуется`,
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.job.update({
        where: { id: jobId },
        data: {
          status: 'active',
          verified: true,
          publishedAt: new Date(),
          lastSeenAt: new Date(),
          lastCheckedAt: new Date(),
        },
      });

      await tx.jobEvent.create({
        data: { jobId, type: 'moderated', payload: { decision: 'approve' } },
      });

      return saved;
    });

    return { id: updated.id, status: updated.status };
  }

  async reject(jobId: string, reason?: string) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }
    if (job.status !== 'pending_moderation') {
      throw new ConflictException({
        code: 'JOB_NOT_PENDING',
        message: `Вакансия в статусе ${job.status}, отклонение не требуется`,
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.job.update({
        where: { id: jobId },
        data: { status: 'removed' },
      });

      await tx.jobEvent.create({
        data: { jobId, type: 'moderated', payload: { decision: 'reject', reason: reason ?? null } },
      });

      return saved;
    });

    return { id: updated.id, status: updated.status };
  }
}
