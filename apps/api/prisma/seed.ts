import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  PrismaClient,
  type EmploymentType,
  type ExperienceLevel,
  type PlanCode,
  type WorkMode,
} from '@prisma/client';
import { INDUSTRY_NAMES_RU, PROFESSION_NAMES_RU } from '@stopki/shared';
import { loadDotenv } from '../src/config/load-env';

loadDotenv();

const prisma = new PrismaClient();

const plans: Array<{ code: PlanCode; name: string; limits: Record<string, number | boolean> }> = [
  {
    code: 'free',
    name: 'Free',
    limits: {
      aiRequestsPerMonth: 10,
      savedSearches: 3,
      favorites: 100,
      resumeVersions: 2,
      advancedFilters: false,
    },
  },
  {
    code: 'pro',
    name: 'PRO',
    limits: {
      aiRequestsPerMonth: 500,
      savedSearches: 50,
      favorites: 10_000,
      resumeVersions: 20,
      advancedFilters: true,
    },
  },
];

interface DemoJob {
  externalId: string;
  title: string;
  company: string;
  description: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  city: string;
  countryCode: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  skills: string[];
  publishedDaysAgo: number;
  url: string;
}

async function seedPlans(): Promise<void> {
  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: { name: plan.name, limits: plan.limits },
      create: { code: plan.code, name: plan.name, limits: plan.limits },
    });
  }
}

async function seedDemoJobs(): Promise<number> {
  const source = await prisma.source.upsert({
    where: { slug: 'demo' },
    update: { status: 'active', name: 'Демо-источник' },
    create: {
      slug: 'demo',
      name: 'Демо-источник',
      kind: 'manual',
      status: 'active',
      accessBasis: 'Внутренние демонстрационные данные, не являются реальными вакансиями',
      trustScore: 0.5,
    },
  });

  const raw = await readFile(join(process.cwd(), '..', '..', 'data', 'demo', 'jobs.json'), 'utf8');
  const jobs = JSON.parse(raw) as DemoJob[];
  const now = Date.now();

  for (const item of jobs) {
    const existing = await prisma.jobSource.findUnique({
      where: { sourceId_externalId: { sourceId: source.id, externalId: item.externalId } },
    });

    const publishedAt = new Date(now - item.publishedDaysAgo * 24 * 60 * 60 * 1000);

    if (existing) {
      await prisma.job.update({
        where: { id: existing.jobId },
        data: {
          title: item.title,
          titleNormalized: item.title.toLowerCase(),
          companyName: item.company,
          description: item.description,
          salaryMin: item.salaryMin,
          salaryMax: item.salaryMax,
          salaryCurrency: item.currency,
          locationCity: item.city,
          countryCode: item.countryCode,
          workMode: item.workMode,
          employmentType: item.employmentType,
          experienceLevel: item.experienceLevel,
          skills: item.skills,
          publishedAt,
          lastSeenAt: new Date(now),
          lastCheckedAt: new Date(now),
        },
      });
      continue;
    }

    await prisma.job.create({
      data: {
        ownerType: 'external',
        title: item.title,
        titleNormalized: item.title.toLowerCase(),
        companyName: item.company,
        description: item.description,
        salaryMin: item.salaryMin,
        salaryMax: item.salaryMax,
        salaryCurrency: item.currency,
        locationCity: item.city,
        countryCode: item.countryCode,
        workMode: item.workMode,
        employmentType: item.employmentType,
        experienceLevel: item.experienceLevel,
        skills: item.skills,
        publishedAt,
        lastSeenAt: new Date(now),
        lastCheckedAt: new Date(now),
        status: 'active',
        qualityScore: 0.75,
        dataOrigin: 'demo',
        sources: {
          create: {
            sourceId: source.id,
            externalId: item.externalId,
            url: item.url,
            isPrimary: true,
            publishedAt,
          },
        },
      },
    });
  }

  return jobs.length;
}

async function seedPlatformJobs(): Promise<number> {
  const platformJobs = [
    {
      title: 'Product Designer',
      company: 'Стопки',
      description:
        'Ищем продуктового дизайнера в команду «Стопок». Задачи: развивать дизайн-систему Emerald Noir, проектировать сценарии поиска работы, проводить интервью с соискателями. Работа удалённая, команда небольшая — влияние на продукт с первого дня.',
      salaryMin: 180000,
      salaryMax: 260000,
      skills: ['Figma', 'Design System', 'UX Research'],
      workMode: 'remote' as WorkMode,
    },
    {
      title: 'QA Engineer',
      company: 'Стопки',
      description:
        'Нужен QA-инженер для проверки мобильного Mini App и API. Автоматизация на Playwright, тест-планы, релизные проверки. Удалённо, гибкий график.',
      salaryMin: 140000,
      salaryMax: 190000,
      skills: ['Playwright', 'TypeScript', 'API Testing'],
      workMode: 'remote' as WorkMode,
    },
  ];

  let created = 0;

  for (const item of platformJobs) {
    const existing = await prisma.job.findFirst({
      where: { title: item.title, companyName: item.company, ownerType: 'platform' },
      select: { id: true },
    });

    if (existing) {
      continue;
    }

    await prisma.job.create({
      data: {
        ownerType: 'platform',
        title: item.title,
        titleNormalized: item.title.toLowerCase(),
        companyName: item.company,
        description: item.description,
        salaryMin: item.salaryMin,
        salaryMax: item.salaryMax,
        salaryCurrency: 'RUB',
        locationCity: null,
        countryCode: 'RU',
        workMode: item.workMode,
        employmentType: 'full_time',
        experienceLevel: 'middle',
        skills: item.skills,
        publishedAt: new Date(),
        lastSeenAt: new Date(),
        lastCheckedAt: new Date(),
        status: 'active',
        qualityScore: 1,
        dataOrigin: 'demo',
      },
    });

    created += 1;
  }

  return created;
}

interface SourceSeed {
  slug: string;
  name: string;
  kind: 'api' | 'rss' | 'telegram' | 'website' | 'manual' | 'partner';
  status: 'draft' | 'active' | 'paused' | 'degraded' | 'blocked' | 'retired';
  url: string | null;
  accessBasis: string;
  trustScore: number;
  owner: string;
  notes: string;
  pollingPolicy: Record<string, unknown>;
}

async function seedSources(): Promise<number> {
  const raw = await readFile(join(process.cwd(), '..', '..', 'data', 'sources.seed.json'), 'utf8');
  const sources = JSON.parse(raw) as SourceSeed[];

  for (const source of sources) {
    await prisma.source.upsert({
      where: { slug: source.slug },
      create: {
        slug: source.slug,
        name: source.name,
        kind: source.kind,
        status: source.status,
        url: source.url,
        accessBasis: source.accessBasis,
        trustScore: source.trustScore,
        owner: source.owner,
        notes: source.notes,
        pollingPolicy: source.pollingPolicy,
      },
      update: {
        // Статус не перетираем: им управляет админка, а не сид.
        name: source.name,
        kind: source.kind,
        url: source.url,
        accessBasis: source.accessBasis,
        trustScore: source.trustScore,
        owner: source.owner,
        notes: source.notes,
        pollingPolicy: source.pollingPolicy,
      },
    });
  }

  return sources.length;
}

async function seedTaxonomy(): Promise<{ professions: number; industries: number }> {
  for (const [id, nameRu] of Object.entries(PROFESSION_NAMES_RU)) {
    await prisma.profession.upsert({
      where: { id },
      create: { id, nameRu },
      update: { nameRu },
    });
  }

  for (const [id, nameRu] of Object.entries(INDUSTRY_NAMES_RU)) {
    await prisma.industry.upsert({
      where: { id },
      create: { id, nameRu },
      update: { nameRu },
    });
  }

  return {
    professions: Object.keys(PROFESSION_NAMES_RU).length,
    industries: Object.keys(INDUSTRY_NAMES_RU).length,
  };
}

async function seedClassificationMappings(): Promise<number> {
  const mappings: Array<{
    sourceValue: string;
    professionId: string | null;
    industryId: string | null;
    confidence: number;
  }> = [
    { sourceValue: 'Продажи, закупки, снабжение, торговля', professionId: 'sales', industryId: 'ecommerce', confidence: 0.7 },
    { sourceValue: 'Туризм, гостиницы, рестораны', professionId: null, industryId: 'tourism', confidence: 0.7 },
    { sourceValue: 'Рабочие специальности', professionId: 'production', industryId: 'production', confidence: 0.8 },
    { sourceValue: 'Производство', professionId: 'production', industryId: 'production', confidence: 0.8 },
    { sourceValue: 'Строительство, ремонт, стройматериалы, недвижимость', professionId: 'construction', industryId: 'construction', confidence: 0.8 },
    { sourceValue: 'Добывающая промышленность', professionId: 'production', industryId: 'production', confidence: 0.75 },
    { sourceValue: 'Образование, наука', professionId: 'education', industryId: 'education', confidence: 0.8 },
    { sourceValue: 'Информационные технологии, телекоммуникации', professionId: 'it', industryId: 'it', confidence: 0.85 },
    { sourceValue: 'Финансы, бухгалтерия, банки', professionId: 'finance', industryId: 'finance', confidence: 0.85 },
    { sourceValue: 'Медицина, фармацевтика', professionId: 'medicine', industryId: 'medicine', confidence: 0.85 },
    { sourceValue: 'Транспорт, логистика, склад', professionId: 'logistics', industryId: 'production', confidence: 0.8 },
  ];

  for (const mapping of mappings) {
    await prisma.classificationMapping.upsert({
      where: { source_sourceValue: { source: 'trudvsem', sourceValue: mapping.sourceValue } },
      create: {
        source: 'trudvsem',
        sourceValue: mapping.sourceValue,
        professionId: mapping.professionId,
        industryId: mapping.industryId,
        confidence: mapping.confidence,
      },
      update: {
        professionId: mapping.professionId,
        industryId: mapping.industryId,
        confidence: mapping.confidence,
      },
    });
  }

  return mappings.length;
}

async function main(): Promise<void> {
  await seedPlans();
  const demoCount = await seedDemoJobs();
  const platformCount = await seedPlatformJobs();
  const sourceCount = await seedSources();
  const taxonomy = await seedTaxonomy();
  const mappings = await seedClassificationMappings();

  console.warn(
    `Сиды применены: тарифы ${plans.map((plan) => plan.code).join(', ')}, демо-вакансий: ${demoCount}, вакансий платформы: ${platformCount}, источников: ${sourceCount}, профессий: ${taxonomy.professions}, отраслей: ${taxonomy.industries}, маппингов: ${mappings}`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Ошибка сидов:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
