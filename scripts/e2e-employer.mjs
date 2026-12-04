/**
 * Сквозная проверка S9: кабинет работодателя и отклики.
 * Запуск: node scripts/e2e-employer.mjs http://127.0.0.1:5174/ http://127.0.0.1:3000
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const api = process.argv[3] ?? 'http://127.0.0.1:3000';
const cabinetShot = resolve('docs/assets/s9-employer.png');
const jobShot = resolve('docs/assets/s9-employer-job.png');
await mkdir(dirname(cabinetShot), { recursive: true });

const login = await fetch(`${api}/api/v1/auth/dev-login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-dev-secret': 'local-development-secret' },
  body: JSON.stringify({ telegramUserId: 555000111, firstName: 'Мария' }),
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
  await context.addInitScript((refreshToken) => {
    window.localStorage.setItem('stopki.refresh', refreshToken);
  }, login.refreshToken);

  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console: ${message.text()}`);
    }
  });

  await page.goto(`${base}employer`, { waitUntil: 'networkidle' });
  await page.getByText('Мои вакансии').waitFor({ timeout: 20_000 });
  const company = await page.getByRole('heading', { level: 1 }).textContent();
  const jobsCount = await page.locator('a[href^="/employer/jobs/"]').count();
  console.log(`кабинет: ${company}, вакансий: ${jobsCount}`);
  await page.screenshot({ path: cabinetShot });

  await page.getByText('Senior Frontend Developer').first().click();
  await page.getByText('Отклики', { exact: true }).waitFor({ timeout: 10_000 });
  const applicant = await page.getByText('Разработчик').first().textContent();
  console.log(`карточка вакансии: отклик от «${applicant}»`);
  await page.screenshot({ path: jobShot });

  console.log(`скриншоты: ${cabinetShot}, ${jobShot}`);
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
