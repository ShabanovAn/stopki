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
import type { Application, ApplicationChannel, ApplicationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { canConfirmManually, initialStatus, resolveChannel } from './policy';

const USER_STATUSES: ApplicationStatus[] = ['viewed', 'invited', 'rejected', 'cancelled'];

export function toApplicationState(application: Application): ApplicationState {
  return {
    id: application.id,
    channel: application.channel,
    status: application.status,
    resumeId: application.resumeId,
    coverLetterId: application.coverLetterId,
    createdAt: application.createdAt.toISOString(),
    confirmedAt: application.confirmedAt?.toISOString() ?? null,
    confirmationSource: application.confirmationSource ?? null,
    employerViewedAt: application.employerViewedAt?.toISOString() ?? null,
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

    const [resume, letter] = await Promise.all([
      input.resumeId
        ? this.prisma.resume.findFirst({ where: { id: input.resumeId, userId } })
        : Promise.resolve(null),
      input.coverLetterId
        ? this.prisma.coverLetter.findFirst({ where: { id: input.coverLetterId, userId } })
        : Promise.resolve(null),
    ]);

    if (input.resumeId && !resume) {
      throw new NotFoundException({ code: 'RESUME_NOT_FOUND', message: 'Резюме не найдено' });
    }
    if (input.coverLetterId && !letter) {
      throw new NotFoundException({ code: 'COVER_LETTER_NOT_FOUND', message: 'Письмо не найдено' });
    }

    const letterText = input.coverLetter ?? letter?.text ?? null;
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
          coverLetter: letterText,
          resumeSnapshot: input.resumeText ?? null,
          resumeId: input.resumeId ?? null,
          coverLetterId: input.coverLetterId ?? null,
          sourceUrl: channel === 'external_redirect' ? redirectUrl : null,
          redirectUrl,
          redirectedAt: channel === 'external_redirect' ? now : null,
          confirmedAt: isConfirmed ? now : null,
          confirmationSource: isConfirmed ? 'platform' : null,
        },
        update: {
          status,
          coverLetter: letterText ?? existing?.coverLetter ?? null,
          resumeSnapshot: input.resumeText ?? existing?.resumeSnapshot ?? null,
          resumeId: input.resumeId ?? existing?.resumeId ?? null,
          coverLetterId: input.coverLetterId ?? existing?.coverLetterId ?? null,
          sourceUrl: channel === 'external_redirect' ? redirectUrl : null,
          redirectUrl,
          redirectedAt: channel === 'external_redirect' ? now : existing?.redirectedAt ?? null,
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

  async updateExternalStatus(
    userId: string,
    applicationId: string,
    status: ApplicationStatus,
  ): Promise<ApplicationState> {
    if (!USER_STATUSES.includes(status)) {
      throw new BadRequestException({
        code: 'STATUS_NOT_ALLOWED',
        message: 'Пользователь может ставить только viewed, invited, rejected или cancelled',
      });
    }

    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application || application.userId !== userId) {
      throw new NotFoundException({ code: 'APPLICATION_NOT_FOUND', message: 'Отклик не найден' });
    }

    if (application.channel !== 'external_redirect') {
      throw new BadRequestException({
        code: 'EXTERNAL_ONLY',
        message: 'Статусы внешнего отклика меняет только пользователь',
      });
    }

    if (application.status === status) {
      return toApplicationState(application);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.application.update({ where: { id: applicationId }, data: { status } });
      await tx.applicationEvent.create({
        data: {
          applicationId,
          fromStatus: application.status,
          toStatus: status,
          note: 'Пользователь обновил статус внешнего отклика',
        },
      });
      return saved;
    });

    return toApplicationState(updated);
  }

  async list(
    userId: string,
    filters: { type?: 'internal' | 'external'; status?: ApplicationStatus } = {},
  ): Promise<ApplicationsResponse> {
    const where = {
      userId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.type === 'internal'
        ? { channel: 'internal' as ApplicationChannel }
        : filters.type === 'external'
          ? { channel: 'external_redirect' as ApplicationChannel }
          : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.application.findMany({
        where,
        include: {
          job: { select: { title: true, companyName: true } },
          resume: { select: { title: true } },
          coverLetterRef: { select: { title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.application.count({ where }),
    ]);

    const items: ApplicationItem[] = rows.map((row) => ({
      ...toApplicationState(row),
      jobId: row.jobId,
      jobTitle: row.job.title,
      company: row.job.companyName,
      coverLetter: row.coverLetter,
      resumeTitle: row.resume?.title ?? null,
      coverLetterTitle: row.coverLetterRef?.title ?? null,
      sourceUrl: row.sourceUrl,
    }));

    return { items, total };
  }
}

