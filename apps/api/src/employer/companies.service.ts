import { ConflictException, Injectable } from '@nestjs/common';
import type { Company, CreateCompanyInput, EmployerState } from '@stopki/shared';
import { PrismaService } from '../prisma/prisma.module';

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
  й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '',
  э: 'e', ю: 'yu', я: 'ya',
};

export function slugifyCompany(name: string): string {
  const latin = name
    .toLowerCase()
    .split('')
    .map((char) => TRANSLIT[char] ?? char)
    .join('');

  return (
    latin
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'company'
  );
}

function toCompany(company: {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  website: string | null;
  verificationStatus: string;
}): Company {
  return {
    id: company.id,
    name: company.name,
    slug: company.slug,
    description: company.description,
    website: company.website,
    verificationStatus: company.verificationStatus as Company['verificationStatus'],
  };
}

@Injectable()
export class CompaniesService {
  constructor(private readonly prisma: PrismaService) {}

  async getState(userId: string): Promise<EmployerState> {
    const membership = await this.prisma.companyMember.findFirst({
      where: { userId },
      include: { company: true },
      orderBy: { createdAt: 'asc' },
    });

    return { company: membership ? toCompany(membership.company) : null };
  }

  async create(userId: string, input: CreateCompanyInput): Promise<EmployerState> {
    const existing = await this.prisma.companyMember.findFirst({
      where: { userId },
      select: { companyId: true },
    });

    if (existing) {
      throw new ConflictException({
        code: 'COMPANY_ALREADY_EXISTS',
        message: 'У вас уже есть компания',
      });
    }

    const slug = await this.reserveSlug(input.name);

    const company = await this.prisma.$transaction(async (tx) => {
      const created = await tx.company.create({
        data: {
          name: input.name,
          slug,
          description: input.description ?? null,
          website: input.website ?? null,
          createdBy: userId,
        },
      });

      await tx.companyMember.create({
        data: { companyId: created.id, userId, role: 'owner' },
      });

      await tx.userRoleAssignment.upsert({
        where: { userId_role: { userId, role: 'employer' } },
        create: { userId, role: 'employer' },
        update: {},
      });

      return created;
    });

    return { company: toCompany(company) };
  }

  private async reserveSlug(name: string): Promise<string> {
    const base = slugifyCompany(name);

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
      const taken = await this.prisma.company.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!taken) {
        return candidate;
      }
    }

    return `${base}-${Date.now().toString(36)}`;
  }
}
