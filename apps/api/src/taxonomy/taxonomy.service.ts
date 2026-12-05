import { Injectable } from '@nestjs/common';
import type { TaxonomyResponse } from '@stopki/shared';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class TaxonomyService {
  constructor(private readonly prisma: PrismaService) {}

  async professions(): Promise<TaxonomyResponse> {
    const rows = await this.prisma.profession.findMany({
      where: { isActive: true },
      orderBy: { nameRu: 'asc' },
    });
    return { items: rows.map((row) => ({ id: row.id, nameRu: row.nameRu })) };
  }

  async industries(): Promise<TaxonomyResponse> {
    const rows = await this.prisma.industry.findMany({
      where: { isActive: true },
      orderBy: { nameRu: 'asc' },
    });
    return { items: rows.map((row) => ({ id: row.id, nameRu: row.nameRu })) };
  }
}
