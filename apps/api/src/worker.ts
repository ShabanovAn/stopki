import { Inject, Injectable, Logger, Module, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { AppConfigModule, ENV } from './config/config.module';
import { loadDotenv } from './config/load-env';
import type { Env } from './config/env';
import { PrismaModule } from './prisma/prisma.module';
import { INGEST_QUEUE } from './sources/ingest.queue';
import { IngestService } from './sources/ingest.service';
import { SourcesModule } from './sources/sources.module';

const SYSTEM_QUEUE = 'system';

@Injectable()
class WorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WorkerService.name);
  private readonly connection: Redis;
  private readonly ingestConnection: Redis;
  private workers: Worker[] = [];

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly ingest: IngestService,
  ) {
    this.connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
    this.ingestConnection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  }

  async onModuleInit(): Promise<void> {
    const system = new Worker(
      SYSTEM_QUEUE,
      async (job) => {
        this.logger.log(`Обработана задача ${job.id} (${job.name})`);
      },
      { connection: this.connection, concurrency: 2 },
    );

    const ingest = new Worker(
      INGEST_QUEUE,
      async (job) => {
        const { sourceId, dryRun } = job.data as { sourceId: string; dryRun?: boolean };
        this.logger.log(`Сбор источника ${sourceId} (dryRun=${dryRun === true})`);
        const result = await this.ingest.run(sourceId, { dryRun });
        this.logger.log(
          `Источник ${sourceId}: получено ${result.stats.fetched}, создано ${result.stats.created}, обновлено ${result.stats.updated}, объединено ${result.stats.merged}, ошибок ${result.stats.errors}`,
        );
        return result;
      },
      { connection: this.ingestConnection, concurrency: 2 },
    );

    for (const worker of [system, ingest]) {
      worker.on('failed', (job, error) => {
        this.logger.error(`Задача ${job?.id ?? 'unknown'} упала: ${error.message}`);
      });
      this.workers.push(worker);
    }

    this.logger.log(`Воркер слушает очереди "${SYSTEM_QUEUE}" и "${INGEST_QUEUE}"`);
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close()));
    await this.connection.quit();
    await this.ingestConnection.quit();
  }
}

@Module({
  imports: [AppConfigModule, PrismaModule, SourcesModule],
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
