import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  PrismaClient,
  type EmploymentType,
  type ExperienceLevel,
  type PlanCode,
  type WorkMode,
} from '@prisma/client';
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

async function main(): Promise<void> {
  await seedPlans();
  const demoCount = await seedDemoJobs();
  const platformCount = await seedPlatformJobs();

  console.warn(
    `Сиды применены: тарифы ${plans.map((plan) => plan.code).join(', ')}, демо-вакансий: ${demoCount}, вакансий платформы: ${platformCount}`,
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
