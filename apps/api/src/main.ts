import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Logger, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { ENV } from './config/config.module';
import { loadDotenv } from './config/load-env';
import type { Env } from './config/env';

async function bootstrap(): Promise<void> {
  loadDotenv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const env = app.get<Env>(ENV);

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: env.corsOrigins, credentials: true });
  app.enableShutdownHooks();

  // Один домен для Mini App: API отдаёт и собранный web, иначе Telegram-страница
  // и запросы к API жили бы на разных origin.
  if (env.serveWeb) {
    const webDist = resolve(process.cwd(), env.WEB_DIST);
    if (existsSync(join(webDist, 'index.html'))) {
      app.useStaticAssets(webDist, { index: false });
      app.use((request: Request, response: Response, next: NextFunction) => {
        if (request.method !== 'GET' || request.path.startsWith('/api')) {
          next();
          return;
        }
        response.sendFile(join(webDist, 'index.html'));
      });
      Logger.log(`Web раздаётся из ${webDist}`, 'Bootstrap');
    } else {
      Logger.warn(`SERVE_WEB=true, но ${webDist}/index.html не найден`, 'Bootstrap');
    }
  }

  await app.listen(env.PORT);
  Logger.log(`API доступен на http://127.0.0.1:${env.PORT}/api`, 'Bootstrap');
}

bootstrap().catch((error: unknown) => {
  console.error('Не удалось запустить API:', error);
  process.exit(1);
});
