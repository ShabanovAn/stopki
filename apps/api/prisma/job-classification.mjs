import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });
const jobId = process.argv[2];

const job = await prisma.job.findUnique({
  where: { id: jobId },
  select: {
    title: true,
    professionId: true,
    industryId: true,
    classificationSource: true,
    professionConfidence: true,
  },
});
const corrections = await prisma.classificationCorrection.findMany({
  where: { jobId },
  orderBy: { createdAt: 'asc' },
  select: { field: true, oldValue: true, newValue: true, correctedBy: true },
});

console.log(JSON.stringify({ job, corrections }, null, 2));
await prisma.$disconnect();
