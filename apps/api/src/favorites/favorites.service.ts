import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { FavoriteItem, FavoritesResponse } from '@stopki/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { toJobCard, toMatchProfile } from '../feed/job-card.mapper';
import { decodeFavoriteCursor, encodeFavoriteCursor } from './favorites-cursor';

const JOB_INCLUDE = {
  sources: { include: { source: { select: { name: true } } } },
} satisfies Prisma.JobInclude;

@Injectable()
export class FavoritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(userId: string, limit: number, rawCursor?: string): Promise<FavoritesResponse> {
    const cursor = rawCursor ? decodeFavoriteCursor(rawCursor) : null;
    if (rawCursor && !cursor) {
      throw new BadRequestException({
        code: 'FAVORITES_INVALID_CURSOR',
        message: 'Курсор избранного недействителен',
      });
    }

    const [profile, total] = await Promise.all([
      this.prisma.profile.findUnique({ where: { userId } }),
      this.prisma.favorite.count({ where: { userId } }),
    ]);

    const rows = await this.prisma.favorite.findMany({
      where: {
        userId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                { createdAt: new Date(cursor.createdAt), jobId: { gt: cursor.jobId } },
              ],
            }
          : {}),
      },
      include: { job: { include: JOB_INCLUDE } },
      orderBy: [{ createdAt: 'desc' }, { jobId: 'asc' }],
      take: limit + 1,
    });

    const page = rows.slice(0, limit);
    const matchProfile = profile ? toMatchProfile(profile) : null;

    const items: FavoriteItem[] = page.map((row) => ({
      ...toJobCard(row.job, matchProfile),
      note: row.note,
      savedAt: row.createdAt.toISOString(),
    }));

    const last = page.at(-1);
    const nextCursor =
      rows.length > limit && last
        ? encodeFavoriteCursor({ createdAt: last.createdAt.toISOString(), jobId: last.jobId })
        : null;

    return { items, total, nextCursor };
  }

  async add(userId: string, jobId: string): Promise<{ ok: true }> {
    const job = await this.prisma.job.findUnique({ where: { id: jobId }, select: { id: true } });
    if (!job) {
      throw new NotFoundException({ code: 'JOB_NOT_FOUND', message: 'Вакансия не найдена' });
    }

    const existing = await this.prisma.favorite.findUnique({
      where: { userId_jobId: { userId, jobId } },
      select: { userId: true },
    });
    if (!existing) {
      await this.entitlements.assertCanAddFavorite(userId);
    }

    await this.prisma.$transaction([
      this.prisma.favorite.upsert({
        where: { userId_jobId: { userId, jobId } },
        create: { userId, jobId },
        update: {},
      }),
      this.prisma.userJobSignal.deleteMany({
        where: { userId, jobId, kind: { in: ['save', 'skip'] } },
      }),
      this.prisma.userJobSignal.create({ data: { userId, jobId, kind: 'save' } }),
    ]);

    return { ok: true };
  }

  async remove(userId: string, jobId: string): Promise<{ ok: true }> {
    await this.prisma.$transaction([
      this.prisma.favorite.deleteMany({ where: { userId, jobId } }),
      // Возвращаем вакансию в стопку: решение «сохранить» больше не действует.
      this.prisma.userJobSignal.deleteMany({ where: { userId, jobId, kind: 'save' } }),
    ]);

    return { ok: true };
  }

  async updateNote(userId: string, jobId: string, note: string | null): Promise<{ jobId: string; note: string | null }> {
    const existing = await this.prisma.favorite.findUnique({
      where: { userId_jobId: { userId, jobId } },
      select: { jobId: true },
    });

    if (!existing) {
      throw new NotFoundException({ code: 'FAVORITE_NOT_FOUND', message: 'Вакансия не в избранном' });
    }

    const updated = await this.prisma.favorite.update({
      where: { userId_jobId: { userId, jobId } },
      data: { note },
    });

    return { jobId, note: updated.note };
  }
}
