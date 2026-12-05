import { Injectable, NotFoundException } from '@nestjs/common';
import type { CoverLetter, CoverLettersResponse } from '@stopki/shared';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class CoverLettersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<CoverLettersResponse> {
    const rows = await this.prisma.coverLetter.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    const items: CoverLetter[] = rows.map((row) => ({
      id: row.id,
      title: row.title,
      text: row.text,
      updatedAt: row.updatedAt.toISOString(),
    }));

    return { items };
  }

  async create(userId: string, input: { title: string; text: string }): Promise<CoverLetter> {
    const created = await this.prisma.coverLetter.create({
      data: { userId, title: input.title, text: input.text },
    });

    return {
      id: created.id,
      title: created.title,
      text: created.text,
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  async remove(userId: string, id: string): Promise<{ ok: true }> {
    const letter = await this.prisma.coverLetter.findUnique({ where: { id } });
    if (!letter || letter.userId !== userId) {
      throw new NotFoundException({ code: 'COVER_LETTER_NOT_FOUND', message: 'Письмо не найдено' });
    }
    await this.prisma.coverLetter.delete({ where: { id } });
    return { ok: true };
  }
}
