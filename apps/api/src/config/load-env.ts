import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';

/**
 * Подхватывает apps/api/.env для локального запуска.
 * В контейнере переменные приходят из окружения — файла нет, и это нормально.
 * Уже заданные переменные не перезаписываются.
 */
export function loadDotenv(): void {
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
