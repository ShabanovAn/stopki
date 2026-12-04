#!/usr/bin/env node
/**
 * Генерирует подписанный initData для локальной проверки эндпоинта /auth/telegram.
 * Использование:
 *   TELEGRAM_BOT_TOKEN=123:ABC node scripts/make-initdata.mjs 123456789
 */
import { createHmac } from 'node:crypto';

const userId = Number(process.argv[2] ?? 123456789);
const botToken = process.argv[3] ?? process.env.TELEGRAM_BOT_TOKEN;

if (!botToken) {
  console.error('Нужен TELEGRAM_BOT_TOKEN (аргументом или переменной окружения)');
  process.exit(1);
}

const params = new URLSearchParams({
  auth_date: String(Math.floor(Date.now() / 1000)),
  query_id: 'AAHsmoke-test-query',
  user: JSON.stringify({
    id: userId,
    first_name: 'Смоук',
    last_name: 'Тест',
    username: 'smoke',
    language_code: 'ru',
  }),
});

const dataCheckString = [...params.entries()]
  .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
  .map(([key, value]) => `${key}=${value}`)
  .join('\n');

const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
const hash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
params.set('hash', hash);

process.stdout.write(params.toString());
