import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } });

const result = await prisma.source.updateMany({ where: { slug: 'trudvsem' }, data: { cursor: null } });
console.log('cursor reset:', result.count);
await prisma.$disconnect();
