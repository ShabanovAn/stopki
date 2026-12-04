import { describe, expect, it, vi } from 'vitest';
import { HealthService } from './health.service';
import type { HealthProbe } from './probes';

function probe(check: () => Promise<void>): HealthProbe {
  return { check };
}

describe('HealthService', () => {
  it('live возвращает ok и версию', () => {
    const service = new HealthService(probe(async () => {}), probe(async () => {}));
    const result = service.live();

    expect(result.status).toBe('ok');
    expect(result.version).toBe('0.1.0');
    expect(result.uptimeSec).toBeGreaterThanOrEqual(0);
  });

  it('ready возвращает ok, когда обе зависимости доступны', async () => {
    const service = new HealthService(probe(async () => {}), probe(async () => {}));
    const result = await service.ready();

    expect(result.status).toBe('ok');
    expect(result.checks.db.status).toBe('ok');
    expect(result.checks.redis.status).toBe('ok');
  });

  it('ready деградирует и не скрывает ошибку БД', async () => {
    const service = new HealthService(
      probe(async () => {
        throw new Error('connection refused');
      }),
      probe(async () => {}),
    );
    const result = await service.ready();

    expect(result.status).toBe('degraded');
    expect(result.checks.db.status).toBe('error');
    expect(result.checks.db.error).toContain('connection refused');
    expect(result.checks.redis.status).toBe('ok');
  });

  it('ready соблюдает таймаут проверки', async () => {
    vi.useFakeTimers();
    try {
      const service = new HealthService(
        probe(() => new Promise<void>(() => {})),
        probe(async () => {}),
      );

      const pending = service.ready();
      await vi.advanceTimersByTimeAsync(2_100);
      const result = await pending;

      expect(result.status).toBe('degraded');
      expect(result.checks.db.error).toMatch(/не уложилась/);
    } finally {
      vi.useRealTimers();
    }
  });
});
