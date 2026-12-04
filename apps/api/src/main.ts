import 'reflect-metadata';
import { Logger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ENV } from './config/config.module';
import { loadDotenv } from './config/load-env';
import type { Env } from './config/env';

async function bootstrap(): Promise<void> {
  loadDotenv();
  const app = await NestFactory.create(AppModule);
  const env = app.get<Env>(ENV);

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: env.corsOrigins, credentials: true });
  app.enableShutdownHooks();

  await app.listen(env.PORT);
  Logger.log(`API доступен на http://127.0.0.1:${env.PORT}/api`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  console.error('Не удалось запустить API:', error);
  process.exit(1);
});
