import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://stopki:stopki@127.0.0.1:55432/stopki',
  REDIS_URL: 'redis://127.0.0.1:56379',
  JWT_SECRET: 'test-jwt-secret-with-at-least-32-symbols!',
  TELEGRAM_BOT_TOKEN: '123456789:AAHtest_token_for_unit_tests_only_1234567',
  DEMO_MODE: 'false',
};

describe('parseEnv', () => {
  it('подставляет значения по умолчанию', () => {
    const env = parseEnv(base);
    expect(env.APP_ENV).toBe('development');
    expect(env.PORT).toBe(3000);
    expect(env.isDevelopment).toBe(true);
    expect(env.corsOrigins).toEqual(['http://localhost:5173']);
  });

  it('падает без DATABASE_URL', () => {
    expect(() => parseEnv({ REDIS_URL: base.REDIS_URL })).toThrow(/DATABASE_URL/);
  });

  it('падает при невалидном REDIS_URL', () => {
    expect(() => parseEnv({ ...base, REDIS_URL: 'не-url' })).toThrow(/REDIS_URL/);
  });

  it('требует JWT_SECRET', () => {
    const { JWT_SECRET: _secret, ...withoutSecret } = base;
    expect(() => parseEnv(withoutSecret)).toThrow(/JWT_SECRET/);
  });

  it('требует достаточно длинный JWT_SECRET', () => {
    expect(() => parseEnv({ ...base, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('требует bot token в production', () => {
    const { TELEGRAM_BOT_TOKEN: _token, ...withoutToken } = base;
    expect(() => parseEnv({ ...withoutToken, APP_ENV: 'production' })).toThrow(/TELEGRAM_BOT_TOKEN/);
  });

  it('запрещает DEV_AUTH_SECRET в production', () => {
    expect(() =>
      parseEnv({
        ...base,
        APP_ENV: 'production',
        DEV_AUTH_SECRET: 'development-secret-value',
      }),
    ).toThrow(/DEV_AUTH_SECRET/);
  });

  it('запрещает DEMO_MODE в production', () => {
    expect(() =>
      parseEnv({
        ...base,
        APP_ENV: 'production',
        DEMO_MODE: 'true',
      }),
    ).toThrow(/DEMO_MODE/);
  });

  it('разбирает список CORS-источников', () => {
    const env = parseEnv({ ...base, CORS_ORIGINS: 'https://a.example, https://b.example ' });
    expect(env.corsOrigins).toEqual(['https://a.example', 'https://b.example']);
  });

  it('приводит PORT к числу', () => {
    const env = parseEnv({ ...base, PORT: '8080' });
    expect(env.PORT).toBe(8080);
  });
});
