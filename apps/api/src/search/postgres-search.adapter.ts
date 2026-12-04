import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toSearchFilters, type SearchQuery, type SearchResponse } from '@stopki/shared';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { toJobCard, toMatchProfile } from '../feed/job-card.mapper';
import { PrismaService } from '../prisma/prisma.module';
import { buildSearchOrder, buildSearchWhere, parseOffset } from './query-builder';
import type { SearchPort } from './search.port';

/**
 * MVP-реализация поиска на PostgreSQL: полнотекстовый `to_tsvector('russian')`
 * и фильтры в SQL. На объёме заменяется адаптером OpenSearch за тем же портом.
 */
@Injectable()
export class PostgresSearchAdapter implements SearchPort {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async search(userId: string, query: SearchQuery): Promise<SearchResponse> {
    const filters = toSearchFilters(query);
    const offset = parseOffset(query.cursor);
    const where = buildSearchWhere(filters, this.env.demoMode);
    const order = buildSearchOrder(filters);

    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT id FROM jobs WHERE ${where} ${order} LIMIT ${query.limit} OFFSET ${offset}`,
    );

    const [countRow] = await this.prisma.$queryRaw<Array<{ total: number }>>(
      Prisma.sql`SELECT count(*)::int AS total FROM jobs WHERE ${where}`,
    );
    const total = Number(countRow?.total ?? 0);

    if (rows.length === 0) {
      return { items: [], total, nextCursor: null };
    }

    const [profile, jobs] = await Promise.all([
      this.prisma.profile.findUnique({ where: { userId } }),
      this.prisma.job.findMany({
        where: { id: { in: rows.map((row) => row.id) } },
        include: { sources: { include: { source: { select: { name: true } } } } },
      }),
    ]);

    const byId = new Map(jobs.map((job) => [job.id, job]));
    const matchProfile = profile ? toMatchProfile(profile) : null;

    const items = rows.flatMap((row) => {
      const job = byId.get(row.id);
      return job ? [toJobCard(job, matchProfile)] : [];
    });

    const nextOffset = offset + items.length;
    return {
      items,
      total,
      nextCursor: nextOffset < total ? String(nextOffset) : null,
    };
  }
}
