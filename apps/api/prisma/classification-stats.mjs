import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

const jobs = await prisma.job.findMany({
  where: { sources: { some: { source: { slug: 'trudvsem' } } } },
  select: { professionId: true, industryId: true, classificationSource: true },
});

const total = jobs.length;
const withProfession = jobs.filter((job) => job.professionId !== null).length;
const withIndustry = jobs.filter((job) => job.industryId !== null).length;
const nullBoth = jobs.filter((job) => !job.professionId && !job.industryId).length;
const bySource = jobs.reduce((acc, job) => {
  const key = job.classificationSource ?? 'null';
  acc[key] = (acc[key] ?? 0) + 1;
  return acc;
}, {});

console.log(JSON.stringify({ total, withProfession, withIndustry, nullBoth, bySource }, null, 2));
await prisma.$disconnect();
