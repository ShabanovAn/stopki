import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';

/**
 * Подхватывает apps/api/.env для локального запуска.
 * В контейнере и на хостинге переменные приходят из окружения — файла нет, и это нормально.
 * В production .env не читается: настройки приходят только из окружения.
 */
export function loadDotenv(): void {
  if (process.env.APP_ENV === 'production') {
    return;
  }

  const candidates = [
    join(process.cwd(), '.env'),
    join(__dirname, '..', '.env'),
    join(__dirname, '..', '..', '.env'),
  ];

  for (const file of candidates) {
    if (existsSync(file)) {
      loadEnvFile(file);
      return;
    }
  }
}
