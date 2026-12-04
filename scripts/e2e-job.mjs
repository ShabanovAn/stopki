/**
 * Сквозная проверка S6: детальная вакансия, отклик, подтверждение.
 * Запуск: node scripts/e2e-job.mjs http://127.0.0.1:5174/
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const detailShot = resolve('docs/assets/s6-job.png');
const appliedShot = resolve('docs/assets/s6-applied.png');
const applicationsShot = resolve('docs/assets/s6-applications.png');
await mkdir(dirname(detailShot), { recursive: true });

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
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console: ${message.text()}`);
    }
  });

  await page.goto(`${base}search?q=DevOps`, { waitUntil: 'networkidle' });
  await page.getByText('DevOps Engineer').first().click();
  await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 15_000 });

  const title = await page.getByRole('heading', { level: 1 }).textContent();
  console.log(`детальная: ${title}`);
  await page.screenshot({ path: detailShot });

  await page.getByRole('button', { name: 'Сохранить в избранное' }).click();
  await page.getByRole('button', { name: 'Убрать из избранного' }).waitFor({ timeout: 5_000 });
  console.log('избранное: переключается');

  const popupPromise = page.waitForEvent('popup', { timeout: 10_000 }).catch(() => null);
  await page.getByRole('button', { name: 'Перейти к отклику' }).click();
  await page.getByText('Открыли первоисточник').waitFor({ timeout: 10_000 });
  const popup = await popupPromise;
  console.log(`внешний отклик: открыт ${popup ? popup.url() : 'без всплывающего окна'}`);
  if (popup) {
    await popup.close();
  }

  await page.getByRole('button', { name: 'Отметить отправленным' }).waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Отметить отправленным' }).click();
  await page.getByText('Отмечено как отправленное').waitFor({ timeout: 10_000 });
  await page.getByRole('button', { name: /Отклик отправлен/ }).waitFor({ timeout: 10_000 });
  console.log('подтверждение вручную: статус отправлен');
  await page.screenshot({ path: appliedShot });

  await page.goto(`${base}applications`, { waitUntil: 'networkidle' });
  await page.getByText(/Отклики ·/).waitFor({ timeout: 10_000 });
  const count = await page.getByText(/Отклики ·/).textContent();
  console.log(`список откликов: ${count}`);
  await page.screenshot({ path: applicationsShot });

  console.log(`скриншоты: ${detailShot}, ${appliedShot}, ${applicationsShot}`);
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
