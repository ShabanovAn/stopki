/**
 * Сквозная проверка S11: экран тарифа и лимитов.
 * Запуск: node scripts/e2e-plan.mjs http://127.0.0.1:5174/ http://127.0.0.1:3000
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const api = process.argv[3] ?? 'http://127.0.0.1:3000';
const shot = resolve('docs/assets/s11-plan.png');
await mkdir(dirname(shot), { recursive: true });

const login = await fetch(`${api}/api/v1/auth/dev-login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-dev-secret': 'local-development-secret' },
  body: JSON.stringify({ telegramUserId: 123456789, firstName: 'Разработчик' }),
}).then((response) => response.json());

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
    colorScheme: 'dark',
  });
  await context.addInitScript((token) => {
    window.localStorage.setItem('stopki.refresh', token);
  }, login.refreshToken);

  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console: ${message.text()}`);
    }
  });

  await page.goto(`${base}plan`, { waitUntil: 'networkidle' });
  await page.getByText('Тариф и лимиты').first().waitFor({ timeout: 20_000 });
  await page.getByText('PRO активен').first().waitFor({ timeout: 10_000 });

  const usage = await page.getByText(/\/ 500/).first().textContent();
  console.log(`PRO активен, лимит AI: ${usage}`);
  await page.screenshot({ path: shot });
  console.log(`скриншот: ${shot}`);
} finally {
  await browser.close();
}

if (errors.length > 0) {
  console.error('Ошибки в браузере:');
  for (const line of errors) {
    console.error(' ', line);
  }
  process.exitCode = 1;
}
