import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  ApplicationItem,
  ApplicationState,
  ApplicationsResponse,
  ApplyInput,
  ApplyResult,
} from '@stopki/shared';
import type { Application } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { canConfirmManually, initialStatus, resolveChannel } from './policy';

export function toApplicationState(application: Application): ApplicationState {
  return {
    id: application.id,
    channel: application.channel,
    status: application.status,
    createdAt: application.createdAt.toISOString(),
    confirmedAt: application.confirmedAt?.toISOString() ?? null,
    confirmationSource: application.confirmationSource ?? null,
  };
}

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async apply(userId: string, jobId: string, input: ApplyInput): Promise<ApplyResult> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { sources: true },
    });

    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    if (job.status === 'closed' || job.status === 'removed') {
      throw new ConflictException({
        code: 'JOB_CLOSED',
        message: 'Вакансия больше не принимает отклики',
      });
    }

    const channel = resolveChannel(job.ownerType);
    const primary = job.sources.find((source) => source.isPrimary) ?? job.sources[0];
    const redirectUrl = primary?.url ?? null;

    if (channel === 'external_redirect' && !redirectUrl) {
      throw new BadRequestException({
        code: 'NO_SOURCE_URL',
        message: 'У вакансии нет ссылки на первоисточник',
      });
    }

    const status = initialStatus(channel);
    const isConfirmed = channel === 'internal';
    const now = new Date();

    const application = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.application.findUnique({
        where: { userId_jobId_channel: { userId, jobId, channel } },
      });

      // Уже подтверждённый отклик не откатываем назад в «переход на источник».
      if (existing?.status === 'sent') {
        return existing;
      }

      const saved = await tx.application.upsert({
        where: { userId_jobId_channel: { userId, jobId, channel } },
        create: {
          userId,
          jobId,
          channel,
          status,
          coverLetter: input.coverLetter ?? null,
          redirectUrl,
          confirmedAt: isConfirmed ? now : null,
          confirmationSource: isConfirmed ? 'platform' : null,
        },
        update: {
          status,
          coverLetter: input.coverLetter ?? existing?.coverLetter ?? null,
          redirectUrl,
          confirmedAt: isConfirmed ? now : (existing?.confirmedAt ?? null),
          confirmationSource: isConfirmed ? 'platform' : (existing?.confirmationSource ?? null),
        },
      });

      if (!existing || existing.status !== status) {
        await tx.applicationEvent.create({
          data: {
            applicationId: saved.id,
            fromStatus: existing?.status ?? null,
            toStatus: status,
            note: isConfirmed
              ? 'Отклик отправлен внутри платформы'
              : 'Переход к первоисточнику',
          },
        });
      }

      return saved;
    });

    return {
      application: toApplicationState(application),
      redirectUrl: channel === 'external_redirect' ? redirectUrl : null,
    };
  }

  async confirmManually(userId: string, applicationId: string): Promise<ApplicationState> {
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });

    if (!application || application.userId !== userId) {
      throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND', message: 'Отклик не найден' });
    }

    if (!canConfirmManually(application.channel, application.status)) {
      throw new BadRequestException({
        code: 'CANNOT_CONFIRM',
        message: 'Подтвердить вручную можно только внешний отклик',
      });
    }

    if (application.status === 'sent') {
      return toApplicationState(application);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.application.update({
        where: { id: applicationId },
        data: { status: 'sent', confirmedAt: new Date(), confirmationSource: 'user_manual' },
      });

      await tx.applicationEvent.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: 'sent',
          note: 'Пользователь подтвердил отправку вручную',
        },
      });

      return saved;
    });

    return toApplicationState(updated);
  }

  async list(userId: string): Promise<ApplicationsResponse> {
    const [rows, total] = await Promise.all([
      this.prisma.application.findMany({
        where: { userId },
        include: { job: { select: { title: true, companyName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.application.count({ where: { userId } }),
    ]);

    const items: ApplicationItem[] = rows.map((row) => ({
      ...toApplicationState(row),
      jobId: row.jobId,
      jobTitle: row.job.title,
      company: row.job.companyName,
      coverLetter: row.coverLetter,
    }));

    return { items, total };
  }
}
