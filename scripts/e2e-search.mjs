/**
 * Сквозная проверка S4: поиск, фильтры и сортировка.
 * Запуск: node scripts/e2e-search.mjs http://127.0.0.1:5174/
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const searchShot = resolve('docs/assets/s4-search.png');
const filtersShot = resolve('docs/assets/s4-filters.png');
await mkdir(dirname(searchShot), { recursive: true });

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

  await page.goto(`${base}search?q=frontend`, { waitUntil: 'networkidle' });
  await page.getByText(/Найдено:/).waitFor({ timeout: 20_000 });

  const countBefore = await page.getByText(/Найдено:/).textContent();
  const titlesBefore = await page.locator('article h2').allTextContents();
  console.log(`поиск: ${countBefore}; первые: ${titlesBefore.slice(0, 3).join(' | ')}`);
  await page.screenshot({ path: searchShot });

  await page.getByRole('button', { name: 'Фильтры' }).click();
  await page.getByRole('dialog', { name: 'Фильтры поиска' }).waitFor();
  await page.getByRole('button', { name: 'Удалённо' }).click();
  await page.screenshot({ path: filtersShot });
  await page.getByRole('button', { name: 'Показать' }).click();

  await page.waitForTimeout(500);
  const url = new URL(page.url());
  if (url.searchParams.get('workModes') !== 'remote') {
    throw new Error(`фильтр не попал в URL: ${page.url()}`);
  }
  const countAfter = await page.getByText(/Найдено:/).textContent();
  console.log(`после фильтра: ${countAfter}; URL: ${url.search}`);

  await page.getByRole('button', { name: 'По зарплате' }).click();
  await page.waitForTimeout(400);
  const firstAfterSort = await page.locator('article h2').first().textContent();
  console.log(`после сортировки по зарплате первая: ${firstAfterSort}`);

  console.log(`скриншоты: ${searchShot}, ${filtersShot}`);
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

