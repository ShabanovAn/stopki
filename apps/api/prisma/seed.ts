import { PrismaClient, type PlanCode } from '@prisma/client';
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

async function main(): Promise<void> {
  for (const plan of plans) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: { name: plan.name, limits: plan.limits },
      create: { code: plan.code, name: plan.name, limits: plan.limits },
    });
  }

  console.warn(`Сиды применены: тарифы ${plans.map((plan) => plan.code).join(', ')}`);
}

main()
  .catch((error: unknown) => {
    console.error('Ошибка сидов:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
