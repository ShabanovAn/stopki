import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { REDIS } from '../redis/redis.module';

export const INGEST_QUEUE = 'ingest';

@Injectable()
export class IngestQueue implements OnModuleDestroy {
  private readonly connection: Redis;
  private readonly queue: Queue;

  constructor(@Inject(REDIS) redis: Redis) {
    this.connection = redis.duplicate({ maxRetriesPerRequest: null });
    this.queue = new Queue(INGEST_QUEUE, { connection: this.connection });
  }

  async enqueue(sourceId: string, dryRun: boolean): Promise<string> {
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
    await this.queue.close();
    await this.connection.quit();
  }
}
