import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  EmployerApplication,
  EmployerApplications,
  EmployerJob,
  EmployerJobDetail,
  EmployerJobs,
  JobEvents,
  VacancyInput,
} from '@stopki/shared';
import type { Job } from '@prisma/client';
import { computeContentHash } from '../common/content-hash';
import { PrismaService } from '../prisma/prisma.module';

const EDITABLE_STATUSES = ['draft', 'pending_moderation', 'active'] as const;

function toEmployerJob(job: Job, applicationsCount: number): EmployerJob {
  return {
    id: job.id,
    title: job.title,
    status: job.status,
    city: job.locationCity,
    workMode: job.workMode,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    createdAt: job.createdAt.toISOString(),
    applicationsCount,
  };
}

@Injectable()
export class EmployerJobsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<EmployerJobs> {
    const memberships = await this.prisma.companyMember.findMany({
      where: { userId },
      select: { companyId: true },
    });

    if (memberships.length === 0) {
      return { items: [], total: 0 };
    }

    const companyIds = memberships.map((membership) => membership.companyId);

    const [jobs, total] = await Promise.all([
      this.prisma.job.findMany({
        where: { companyId: { in: companyIds } },
        include: { _count: { select: { applications: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.job.count({ where: { companyId: { in: companyIds } } }),
    ]);

    return {
      items: jobs.map((job) => toEmployerJob(job, job._count.applications)),
      total,
    };
  }

  async create(userId: string, input: VacancyInput): Promise<EmployerJob> {
    const company = await this.requireCompany(userId);
    const contentHash = this.hashFor(company.name, input);

    const duplicate = await this.prisma.job.findFirst({
      where: {
        companyId: company.id,
        contentHash,
        status: { in: ['active', 'pending_moderation'] },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException({
        code: 'DUPLICATE_VACANCY',
        message: 'Такая вакансия уже опубликована',
        details: { jobId: duplicate.id },
      });
    }

    const job = await this.prisma.$transaction(async (tx) => {
      const created = await tx.job.create({
        data: {
          ownerType: 'platform',
          companyId: company.id,
          companyName: company.name,
          title: input.title,
          titleNormalized: input.title.toLowerCase(),
          description: input.description,
          salaryMin: input.salaryMin ?? null,
          salaryMax: input.salaryMax ?? null,
          salaryCurrency: input.salaryCurrency,
          locationCity: input.city ?? null,
          workMode: input.workMode,
          employmentType: input.employmentType,
          experienceLevel: input.experienceLevel,
          skills: input.skills,
          contactTelegram: input.contactTelegram ?? null,
          contactEmail: input.contactEmail ?? null,
          status: 'pending_moderation',
          dataOrigin: 'live',
          qualityScore: 0.8,
          contentHash,
        },
      });

      await tx.jobEvent.create({
        data: { jobId: created.id, type: 'created', actorUserId: userId, payload: { title: created.title } },
      });

      return created;
    });

    return toEmployerJob(job, 0);
  }

  async update(userId: string, jobId: string, input: VacancyInput): Promise<EmployerJob> {
    const job = await this.requireJob(userId, jobId);

    if (!EDITABLE_STATUSES.includes(job.status as (typeof EDITABLE_STATUSES)[number])) {
      throw new ConflictException({
        code: 'JOB_NOT_EDITABLE',
        message: 'Эту вакансию нельзя редактировать',
      });
    }

    const contentHash = this.hashFor(job.companyName, input);
    const duplicate = await this.prisma.job.findFirst({
      where: {
        companyId: job.companyId,
        contentHash,
        status: { in: ['active', 'pending_moderation'] },
        NOT: { id: jobId },
      },
      select: { id: true },
    });

    if (duplicate) {
      throw new ConflictException({
        code: 'DUPLICATE_VACANCY',
        message: 'Такая вакансия уже опубликована',
        details: { jobId: duplicate.id },
      });
    }

    // Изменения активной вакансии уходят на повторную модерацию.
    const nextStatus = job.status === 'active' ? 'pending_moderation' : job.status;

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.job.update({
        where: { id: jobId },
        data: {
          title: input.title,
          titleNormalized: input.title.toLowerCase(),
          description: input.description,
          salaryMin: input.salaryMin ?? null,
          salaryMax: input.salaryMax ?? null,
          salaryCurrency: input.salaryCurrency,
          locationCity: input.city ?? null,
          workMode: input.workMode,
          employmentType: input.employmentType,
          experienceLevel: input.experienceLevel,
          skills: input.skills,
          contactTelegram: input.contactTelegram ?? null,
          contactEmail: input.contactEmail ?? null,
          contentHash,
          status: nextStatus,
        },
      });

      await tx.jobEvent.create({
        data: {
          jobId,
          type: 'edited',
          actorUserId: userId,
          payload: { fields: Object.keys(input) },
        },
      });

      return saved;
    });

    return toEmployerJob(updated, await this.prisma.application.count({ where: { jobId } }));
  }

  async close(userId: string, jobId: string): Promise<EmployerJob> {
    await this.requireJob(userId, jobId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.job.update({
        where: { id: jobId },
        data: { status: 'closed', lastCheckedAt: new Date() },
      });

      await tx.jobEvent.create({
        data: { jobId, type: 'closed', actorUserId: userId },
      });

      return saved;
    });

    return toEmployerJob(updated, await this.prisma.application.count({ where: { jobId } }));
  }

  async detail(userId: string, jobId: string): Promise<EmployerJobDetail> {
    const job = await this.requireJob(userId, jobId);
    const events = await this.prisma.jobEvent.findMany({
      where: { jobId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return {
      ...toEmployerJob(job, await this.prisma.application.count({ where: { jobId } })),
      description: job.description,
      skills: job.skills,
      events: events.map((event) => ({
        id: event.id,
        type: event.type,
        payload: event.payload,
        createdAt: event.createdAt.toISOString(),
      })),
    };
  }

  async applications(userId: string, jobId: string): Promise<EmployerApplications> {
    await this.requireJob(userId, jobId);

    const rows = await this.prisma.application.findMany({
      where: { jobId },
      include: { user: { select: { firstName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const items: EmployerApplication[] = rows.map((row) => ({
      id: row.id,
      status: row.status,
      channel: row.channel,
      createdAt: row.createdAt.toISOString(),
      confirmedAt: row.confirmedAt?.toISOString() ?? null,
      confirmationSource: row.confirmationSource,
      coverLetter: row.coverLetter,
      applicantFirstName: row.user.firstName,
    }));

    return { items, total: items.length };
  }

  async updateApplicationStatus(
    userId: string,
    applicationId: string,
    status: 'viewed' | 'invited' | 'rejected' | 'hired',
  ): Promise<{ id: string; status: string }> {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: { id: true, jobId: true, channel: true, status: true },
    });

    if (!application) {
      throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND', message: 'Отклик не найден' });
    }

    await this.requireJob(userId, application.jobId);

    if (application.channel !== 'internal') {
      throw new BadRequestException({
        code: 'EXTERNAL_APPLICATION',
        message: 'Статус внешнего отклика ставит только соискатель',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.application.update({
        where: { id: applicationId },
        data: {
          status,
          employerViewedAt:
            status === 'viewed' ? new Date() : undefined,
        },
      });

      await tx.applicationEvent.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: status,
          note: 'Работодатель обновил статус отклика',
        },
      });

      return saved;
    });

    return { id: updated.id, status: updated.status };
  }

  async events(userId: string, jobId: string): Promise<JobEvents> {
    await this.requireJob(userId, jobId);

    const events = await this.prisma.jobEvent.findMany({
      where: { jobId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return {
      items: events.map((event) => ({
        id: event.id,
        type: event.type,
        payload: event.payload,
        createdAt: event.createdAt.toISOString(),
      })),
    };
  }

  private hashFor(companyName: string, input: VacancyInput): string {
    return computeContentHash({
      title: input.title,
      companyName,
      city: input.city ?? null,
      salaryMin: input.salaryMin ?? null,
      salaryMax: input.salaryMax ?? null,
      description: input.description,
    });
  }

  private async requireCompany(userId: string) {
    const membership = await this.prisma.companyMember.findFirst({
      where: { userId },
      include: { company: true },
      orderBy: { createdAt: 'asc' },
    });

    if (!membership) {
      throw new ForbiddenException({
        code: 'EMPLOYER_NO_COMPANY',
        message: 'Сначала создайте компанию',
      });
    }

    return membership.company;
  }

  private async requireJob(userId: string, jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { company: true },
    });

    if (!job || !job.companyId) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    const membership = await this.prisma.companyMember.findFirst({
      where: { userId, companyId: job.companyId },
      select: { role: true },
    });

    if (!membership) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    return job;
  }
}

