/**
 * Сквозная проверка S5: избранное, заметка, удаление с отменой.
 * Запуск: node scripts/e2e-favorites.mjs http://127.0.0.1:5174/
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const shot = resolve('docs/assets/s5-favorites.png');
await mkdir(dirname(shot), { recursive: true });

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

  await page.goto(`${base}favorites`, { waitUntil: 'networkidle' });
  await page.getByText(/Избранное ·/).waitFor({ timeout: 20_000 });

  const countBefore = await page.getByText(/Избранное ·/).textContent();
  const title = await page.locator('h2').first().textContent();
  console.log(`избранное: ${countBefore}, первая: ${title}`);

  await page.getByRole('button', { name: /^(Изменить|Добавить)$/ }).first().click();
  const textarea = page.getByPlaceholder(/Например/);
  await textarea.fill('Позвонить в пятницу, уточнить про гибрид');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await page.getByText('Позвонить в пятницу, уточнить про гибрид').waitFor({ timeout: 5_000 });
  console.log('заметка: сохранена');

  await page.screenshot({ path: shot });

  await page.getByRole('button', { name: 'Удалить из избранного' }).first().click();
  await page.getByText('Удалено из избранного').waitFor({ timeout: 5_000 });
  await page.getByRole('button', { name: 'Вернуть' }).click();
  await page.getByText('Удалено из избранного').waitFor({ state: 'detached', timeout: 5_000 });
  await page.getByText('Позвонить в пятницу, уточнить про гибрид').waitFor({ timeout: 5_000 });
  console.log('удаление: отменено, карточка вернулась');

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


