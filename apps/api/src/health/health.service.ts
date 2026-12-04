import { Inject, Injectable } from '@nestjs/common';
import { APP_VERSION } from '../config/env';
import { CACHE_PROBE, DB_PROBE, type HealthProbe } from './probes';

export type CheckStatus = 'ok' | 'error';

export interface CheckResult {
  status: CheckStatus;
  latencyMs: number;
  error?: string;
}

export interface ReadyResult {
  status: 'ok' | 'degraded';
  version: string;
  checks: { db: CheckResult; redis: CheckResult };
  timestamp: string;
}

export interface LiveResult {
  status: 'ok';
  version: string;
  uptimeSec: number;
  timestamp: string;
}

@Injectable()
export class HealthService {
  constructor(
    @Inject(DB_PROBE) private readonly db: HealthProbe,
    @Inject(CACHE_PROBE) private readonly cache: HealthProbe,
  ) {}

  live(): LiveResult {
    return {
      status: 'ok',
      version: APP_VERSION,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }

  async ready(): Promise<ReadyResult> {
    const [db, redis] = await Promise.all([this.runCheck(this.db), this.runCheck(this.cache)]);

    return {
      status: db.status === 'ok' && redis.status === 'ok' ? 'ok' : 'degraded',
      version: APP_VERSION,
      checks: { db, redis },
      timestamp: new Date().toISOString(),
    };
  }

  private async runCheck(probe: HealthProbe): Promise<CheckResult> {
    const startedAt = performance.now();
    try {
      await withTimeout(probe.check(), 2_000);
      return { status: 'ok', latencyMs: Math.round(performance.now() - startedAt) };
    } catch (error) {
      return {
        status: 'error',
        latencyMs: Math.round(performance.now() - startedAt),
        error: error instanceof Error ? error.message : 'неизвестная ошибка',
      };
    }
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`проверка не уложилась в ${timeoutMs} мс`)), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
