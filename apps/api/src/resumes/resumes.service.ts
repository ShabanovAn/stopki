import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Resume, ResumeDetail, ResumesResponse, resumeVersionSchema } from '@stopki/shared';
import type { z } from 'zod';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.module';

type ResumeVersion = z.infer<typeof resumeVersionSchema>;

function readText(content: unknown): string {
  if (content && typeof content === 'object' && !Array.isArray(content) && 'text' in content) {
    const value = (content as { text?: unknown }).text;
    return typeof value === 'string' ? value : '';
  }
  return '';
}

function toVersion(version: {
  id: string;
  versionNo: number;
  content: unknown;
  origin: string;
  createdAt: Date;
}): ResumeVersion {
  return {
    id: version.id,
    versionNo: version.versionNo,
    text: readText(version.content),
    origin: version.origin === 'ai' ? 'ai' : 'user',
    createdAt: version.createdAt.toISOString(),
  };
}

@Injectable()
export class ResumesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(userId: string): Promise<ResumesResponse> {
    const resumes = await this.prisma.resume.findMany({
      where: { userId },
      include: { versions: { orderBy: { versionNo: 'desc' } } },
      orderBy: { createdAt: 'asc' },
    });

    const items: Resume[] = resumes.map((resume) => ({
      id: resume.id,
      title: resume.title,
      isPrimary: resume.isPrimary,
      latest: resume.versions[0] ? toVersion(resume.versions[0]) : null,
      versionsCount: resume.versions.length,
    }));

    return { items };
  }

  async create(userId: string, input: { title: string; text: string }): Promise<ResumeDetail> {
    const resume = await this.prisma.resume.create({
      data: {
        userId,
        title: input.title,
        isPrimary: true,
        versions: { create: { versionNo: 1, content: { text: input.text }, origin: 'user' } },
      },
      select: { id: true },
    });

    return this.detail(userId, resume.id);
  }

  async addVersion(
    userId: string,
    resumeId: string,
    input: { text: string; origin: 'user' | 'ai'; aiRunId?: string },
  ): Promise<ResumeVersion> {
    const resume = await this.prisma.resume.findUnique({
      where: { id: resumeId },
      select: { id: true, userId: true },
    });

    if (!resume || resume.userId !== userId) {
      throw new NotFoundException({ code: 'RESUME_NOT_FOUND', message: 'Резюме не найдено' });
    }

    await this.entitlements.assertCanAddResumeVersion(userId, resumeId);

    if (input.origin === 'ai') {
      if (!input.aiRunId) {
        throw new BadRequestException({
          code: 'AI_RUN_REQUIRED',
          message: 'Для AI-версии нужен идентификатор запуска',
        });
      }
      const run = await this.prisma.aiRun.findFirst({
        where: { id: input.aiRunId, userId },
        select: { id: true },
      });
      if (!run) {
        throw new BadRequestException({ code: 'AI_RUN_NOT_FOUND', message: 'Запуск AI не найден' });
      }
    }

    const last = await this.prisma.resumeVersion.findFirst({
      where: { resumeId },
      orderBy: { versionNo: 'desc' },
      select: { versionNo: true },
    });

    const version = await this.prisma.resumeVersion.create({
      data: {
        resumeId,
        versionNo: (last?.versionNo ?? 0) + 1,
        content: { text: input.text },
        origin: input.origin,
        aiRunId: input.origin === 'ai' ? (input.aiRunId ?? null) : null,
      },
    });

    return toVersion(version);
  }

  async detail(userId: string, resumeId: string): Promise<ResumeDetail> {
    const resume = await this.prisma.resume.findUnique({
      where: { id: resumeId },
      include: { versions: { orderBy: { versionNo: 'desc' } } },
    });

    if (!resume || resume.userId !== userId) {
      throw new NotFoundException({ code: 'RESUME_NOT_FOUND', message: 'Резюме не найдено' });
    }

    const versions = resume.versions.map(toVersion);

    return {
      resume: {
        id: resume.id,
        title: resume.title,
        isPrimary: resume.isPrimary,
        latest: versions[0] ?? null,
        versionsCount: versions.length,
      },
      versions,
    };
  }
}
