import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Resume, ResumeDetail, ResumesResponse, resumeVersionSchema } from '@stopki/shared';
import type { z } from 'zod';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { PrismaService } from '../prisma/prisma.module';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_RESUME = 3;

export interface UploadedResumeFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

async function extractText(file: UploadedResumeFile): Promise<string> {
  const isPdf = file.buffer.subarray(0, 4).toString() === '%PDF';
  const isZip = file.buffer.subarray(0, 2).toString() === 'PK';

  if (isPdf) {
    const parser = new PDFParse({ data: new Uint8Array(file.buffer) });
    try {
      const parsed = await parser.getText();
      return parsed.text.trim();
    } finally {
      await parser.destroy();
    }
  }

  if (isZip && file.originalname.toLowerCase().endsWith('.docx')) {
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    return parsed.value.trim();
  }

  if (file.originalname.toLowerCase().endsWith('.txt') || file.mimetype.startsWith('text/')) {
    return file.buffer.toString('utf8').trim();
  }

  throw new BadRequestException({
    code: 'UNSUPPORTED_FILE',
    message: 'Поддерживаются PDF, DOCX и TXT',
  });
}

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
    origin: version.origin === 'ai' ? 'ai' : version.origin === 'file' ? 'file' : 'user',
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

  async uploadFile(
    userId: string,
    resumeId: string,
    file: UploadedResumeFile,
  ): Promise<{
    file: { id: string; fileName: string; mimeType: string; sizeBytes: number };
    version: ResumeVersion;
  }> {
    if (!file || file.size === 0) {
      throw new BadRequestException({ code: 'EMPTY_FILE', message: 'Файл пустой' });
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        message: 'Файл больше 5 МБ',
      });
    }

    const resume = await this.prisma.resume.findUnique({
      where: { id: resumeId },
      select: { id: true, userId: true },
    });
    if (!resume || resume.userId !== userId) {
      throw new NotFoundException({ code: 'RESUME_NOT_FOUND', message: 'Резюме не найдено' });
    }

    const filesCount = await this.prisma.resumeFile.count({ where: { resumeId } });
    if (filesCount >= MAX_FILES_PER_RESUME) {
      throw new BadRequestException({
        code: 'TOO_MANY_FILES',
        message: 'Можно загрузить не больше 3 файлов на резюме',
      });
    }

    const text = await extractText(file);
    if (text.length < 50) {
      throw new BadRequestException({
        code: 'NO_TEXT',
        message: 'В файле не удалось найти текст резюме',
      });
    }

    const last = await this.prisma.resumeVersion.findFirst({
      where: { resumeId },
      orderBy: { versionNo: 'desc' },
      select: { versionNo: true },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      const version = await tx.resumeVersion.create({
        data: {
          resumeId,
          versionNo: (last?.versionNo ?? 0) + 1,
          content: { text },
          origin: 'file',
        },
      });

      const savedFile = await tx.resumeFile.create({
        data: {
          resumeId,
          userId,
          fileName: file.originalname.slice(0, 200),
          mimeType: file.mimetype || 'application/octet-stream',
          sizeBytes: file.size,
          data: new Uint8Array(file.buffer),
          versionId: version.id,
        },
      });

      return { version, savedFile };
    });

    return {
      file: {
        id: result.savedFile.id,
        fileName: result.savedFile.fileName,
        mimeType: result.savedFile.mimeType,
        sizeBytes: result.savedFile.sizeBytes,
      },
      version: toVersion(result.version),
    };
  }

  async downloadFile(
    userId: string,
    resumeId: string,
    fileId: string,
  ): Promise<{ fileName: string; mimeType: string; buffer: Buffer }> {
    const file = await this.prisma.resumeFile.findUnique({ where: { id: fileId } });
    if (!file || file.resumeId !== resumeId || file.userId !== userId) {
      throw new NotFoundException({ code: 'FILE_NOT_FOUND', message: 'Файл не найден' });
    }

    return { fileName: file.fileName, mimeType: file.mimeType, buffer: Buffer.from(file.data) };
  }

  async deleteFile(userId: string, resumeId: string, fileId: string): Promise<{ ok: true }> {
    const file = await this.prisma.resumeFile.findUnique({ where: { id: fileId } });
    if (!file || file.resumeId !== resumeId || file.userId !== userId) {
      throw new NotFoundException({ code: 'FILE_NOT_FOUND', message: 'Файл не найден' });
    }

    await this.prisma.resumeFile.delete({ where: { id: fileId } });
    return { ok: true };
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


