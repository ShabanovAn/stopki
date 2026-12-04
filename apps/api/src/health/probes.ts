import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { PrismaService } from '../prisma/prisma.module';
import { REDIS } from '../redis/redis.module';

export interface HealthProbe {
  check(): Promise<void>;
}

export const DB_PROBE = Symbol('DB_PROBE');
export const CACHE_PROBE = Symbol('CACHE_PROBE');

@Injectable()
export class PrismaHealthProbe implements HealthProbe {
  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}

@Injectable()
export class RedisHealthProbe implements HealthProbe {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async check(): Promise<void> {
    const pong = await this.redis.ping();
    if (pong !== 'PONG') {
      throw new Error(`Неожиданный ответ Redis: ${pong}`);
    }
  }
}
