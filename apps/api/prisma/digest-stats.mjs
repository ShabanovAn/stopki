import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

const [users, enabled] = await Promise.all([
  prisma.user.count(),
  prisma.user.count({ where: { digestEnabled: true } }),
]);
console.log(JSON.stringify({ users, digestEnabled: enabled }));
await prisma.$disconnect();
