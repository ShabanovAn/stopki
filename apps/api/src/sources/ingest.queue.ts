import { Inject, Injectable, ServiceUnavailableException, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { REDIS } from '../redis/redis.module';

export const INGEST_QUEUE = 'ingest';

@Injectable()
export class IngestQueue implements OnModuleDestroy {
  private readonly connection: Redis | null;
  private readonly queue: Queue | null;

  constructor(@Inject(REDIS) redis: Redis | null) {
    if (!redis) {
      this.connection = null;
      this.queue = null;
      return;
    }
    this.connection = redis.duplicate({ maxRetriesPerRequest: null });
    this.queue = new Queue(INGEST_QUEUE, { connection: this.connection });
  }

  async enqueue(sourceId: string, dryRun: boolean): Promise<string> {
    if (!this.queue) {
      throw new ServiceUnavailableException({
        code: 'QUEUE_DISABLED',
        message: 'Очередь недоступна: REDIS_URL не задан. Запустите сбор синхронно',
      });
    }

    const job = await this.queue.add(
      'source',
      { sourceId, dryRun },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: 50,
        removeOnFail: 50,
      },
    );

    return String(job.id);
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.queue || !this.connection) {
      return;
    }
    await this.queue.close();
    try {
      await this.connection.quit();
    } catch {
      // соединение уже закрыто
    }
  }
}
