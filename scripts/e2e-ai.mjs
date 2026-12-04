/**
 * Сквозная проверка S10: AI-помощник (mock-провайдер).
 * Запуск: node scripts/e2e-ai.mjs http://127.0.0.1:5174/ http://127.0.0.1:3000
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const api = process.argv[3] ?? 'http://127.0.0.1:3000';
const shot = resolve('docs/assets/s10-ai.png');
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

  await page.goto(`${base}ai`, { waitUntil: 'networkidle' });
  await page.getByText('AI-помощник').first().waitFor({ timeout: 20_000 });

  const usage = await page.getByText(/\/\d+ запросов/).first().textContent();
  console.log(`лимит: ${usage}`);

  const select = page.getByLabel('Вакансия');
  await select.waitFor({ timeout: 10_000 });
  const options = await select.locator('option').count();
  if (options < 2) {
    throw new Error('нет сохранённых вакансий для письма');
  }
  await select.selectOption({ index: 1 });

  await page.getByRole('button', { name: 'Письмо' }).click();
  await page.getByText('Сопроводительное письмо').waitFor({ timeout: 15_000 });
  const badge = await page.getByText(/mock:mock-career-v1/).first().textContent();
  console.log(`черновик: провайдер ${badge}`);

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
