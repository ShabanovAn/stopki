import { Inject, Injectable, Logger, Module, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { AppConfigModule, ENV } from './config/config.module';
import { loadDotenv } from './config/load-env';
import type { Env } from './config/env';
import { PrismaModule } from './prisma/prisma.module';

const QUEUE_NAME = 'system';

@Injectable()
class WorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerService.name);
  private readonly connection: Redis;
  private worker?: Worker;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  }

  async onModuleInit(): Promise<void> {
    this.worker = new Worker(
      QUEUE_NAME,
      async (job) => {
        this.logger.log(`Обработана задача ${job.id} (${job.name})`);
      },
      { connection: this.connection, concurrency: 2 },
    );

    this.worker.on('failed', (job, error) => {
      this.logger.error(`Задача ${job?.id ?? 'unknown'} упала: ${error.message}`);
    });

    this.logger.log(`Воркер слушает очередь "${QUEUE_NAME}"`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
    await this.connection.quit();
  }
}

@Module({
  imports: [AppConfigModule, PrismaModule],
  providers: [WorkerService],
})
class WorkerModule {}

async function bootstrap(): Promise<void> {
  loadDotenv();
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: ['error', 'warn', 'log'],
  });
  app.enableShutdownHooks();
}

bootstrap().catch((error: unknown) => {
  console.error('Не удалось запустить воркер:', error);
  process.exit(1);
});
