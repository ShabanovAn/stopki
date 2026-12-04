import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { PrismaService } from '../prisma/prisma.module';
import { REDIS } from '../redis/redis.module';

export interface HealthProbe {
  check(): Promise<void>;
}

/** Зависимость сознательно отключена конфигурацией (например, Redis без REDIS_URL). */
export class DisabledDependencyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DisabledDependencyError';
  }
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
  constructor(@Inject(REDIS) private readonly redis: Redis | null) {}

  async check(): Promise<void> {
    if (!this.redis) {
      throw new DisabledDependencyError('Redis не настроен: REDIS_URL пуст');
    }
    const pong = await this.redis.ping();
    if (pong !== 'PONG') {
      throw new Error(`Неожиданный ответ Redis: ${pong}`);
    }
  }
}
