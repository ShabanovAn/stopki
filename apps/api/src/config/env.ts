import { z } from 'zod';

export const APP_VERSION = '0.1.0';

const rawEnvSchema = z.object({
  APP_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.url({ message: 'DATABASE_URL должен быть валидным URL' }),
  /** Пусто — Redis не используется: rate limit fail-open, очередь отключена, health честно покажет skipped. */
  REDIS_URL: z.union([z.url(), z.literal('')]).default(''),
  SERVE_WEB: z.enum(['true', 'false']).default('false'),
  WEB_DIST: z.string().default('apps/web/dist'),
  TELEGRAM_BOT_TOKEN: z.string().min(20, 'Слишком короткий bot token').optional(),
  BOT_WEBHOOK_SECRET: z.string().min(16, 'BOT_WEBHOOK_SECRET минимум 16 символов').optional(),
  WEBAPP_URL: z.url().default('https://stopki.onrender.com/'),
  DEV_AUTH_SECRET: z.string().min(16, 'DEV_AUTH_SECRET минимум 16 символов').optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET минимум 32 символа'),
  ACCESS_TTL_SEC: z.coerce.number().int().min(60).max(86_400).default(900),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  INITDATA_MAX_AGE_SEC: z.coerce.number().int().min(60).max(86_400).default(3600),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  DEMO_MODE: z.enum(['true', 'false']).default('true'),
  HH_FIXTURES: z.enum(['true', 'false']).default('false'),
  ADMIN_API_TOKEN: z.string().min(16, 'ADMIN_API_TOKEN минимум 16 символов').optional(),
  AI_PROVIDER: z.enum(['disabled', 'openai', 'mock']).default('disabled'),
  AI_CLASSIFICATION_ENABLED: z.enum(['true', 'false']).default('false'),
  AI_BASE_URL: z.url().default('https://api.openai.com/v1'),
  AI_API_KEY: z.string().min(10).optional(),
  AI_MODEL: z.string().default('gpt-4o-mini'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(180_000).default(60_000),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(64).max(16_000).default(2_000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

export type Env = z.infer<typeof rawEnvSchema> & {
  corsOrigins: string[];
  isProduction: boolean;
  isDevelopment: boolean;
  isTest: boolean;
  demoMode: boolean;
  useHhFixtures: boolean;
  serveWeb: boolean;
  aiClassificationEnabled: boolean;
};

/**
 * Разбирает и валидирует переменные окружения.
 * Бросает понятную ошибку — приложение не стартует с небезопасной конфигурацией.
 */
export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = rawEnvSchema.safeParse(source);

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Некорректные переменные окружения:\n${details.join('\n')}`);
  }

  const env = parsed.data;
  const isProduction = env.APP_ENV === 'production';
  const demoMode = env.DEMO_MODE === 'true';

  if (isProduction && demoMode) {
    throw new Error('DEMO_MODE=true запрещён в production: демо-вакансии не должны попадать в выдачу');
  }

  if (isProduction && env.HH_FIXTURES === 'true') {
    throw new Error('HH_FIXTURES=true запрещён в production: фикстуры не должны выглядеть как живой источник');
  }

  if (isProduction && env.AI_PROVIDER === 'mock') {
    throw new Error('AI_PROVIDER=mock запрещён в production: заглушка не должна выдаваться за AI');
  }

  if (env.AI_PROVIDER === 'openai' && !env.AI_API_KEY) {
    throw new Error('AI_PROVIDER=openai требует AI_API_KEY');
  }

  if (isProduction && !env.TELEGRAM_BOT_TOKEN) {
    throw new Error('APP_ENV=production требует TELEGRAM_BOT_TOKEN');
  }

  if (isProduction && env.DEV_AUTH_SECRET) {
    throw new Error('DEV_AUTH_SECRET запрещён в production');
  }

  return {
    ...env,
    corsOrigins: env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    isProduction,
    isDevelopment: env.APP_ENV === 'development',
    isTest: env.APP_ENV === 'test',
    demoMode,
    useHhFixtures: env.HH_FIXTURES === 'true',
    serveWeb: env.SERVE_WEB === 'true',
    aiClassificationEnabled: env.AI_CLASSIFICATION_ENABLED === 'true',
  };
}

