/**
 * Сквозная проверка S3: стопка, свайп кнопками, отмена и пропуск.
 * Запуск: node scripts/e2e-stack.mjs http://127.0.0.1:5174/
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const shot = resolve('docs/assets/s3-stack.png');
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

  await page.goto(base, { waitUntil: 'networkidle' });

  if (await page.getByText('Кем хотите работать?').isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Frontend Developer' }).click();
    await page.getByRole('button', { name: 'Далее' }).click();
    await page.getByRole('button', { name: 'Далее' }).click();
    await page.getByPlaceholder('150 000').fill('200000');
    await page.getByRole('button', { name: 'Показать подборку' }).click();
    console.log('онбординг пройден');
  }

  const card = page.getByTestId('swipe-card');
  await card.waitFor({ timeout: 20_000 });
  const firstTitle = await card.locator('h2').first().textContent();
  console.log(`верхняя карточка: ${firstTitle}`);

  await page.getByRole('button', { name: 'Сохранить вакансию' }).click();
  await page.getByText('Сохранено в избранное').waitFor({ timeout: 5_000 });
  await page.screenshot({ path: shot });
  console.log('сохранение: панель отмены показана');

  await page.getByRole('button', { name: 'Отменить' }).click();
  await page.getByText('Сохранено в избранное').waitFor({ state: 'detached', timeout: 5_000 });
  const restoredTitle = await page.getByTestId('swipe-card').locator('h2').first().textContent();
  if (restoredTitle !== firstTitle) {
    throw new Error(`отмена не вернула карточку: было "${firstTitle}", стало "${restoredTitle}"`);
  }
  console.log('отмена: карточка возвращена');

  await page.getByRole('button', { name: 'Пропустить вакансию' }).click();
  await page.waitForTimeout(600);
  const nextTitle = await page.getByTestId('swipe-card').locator('h2').first().textContent();
  if (nextTitle === firstTitle) {
    throw new Error('пропуск не сменил карточку');
  }
  console.log(`пропуск: следующая карточка "${nextTitle}"`);

  // Настоящий свайп мышью: проверяем жест, а не только кнопки.
  const box = await page.getByTestId('swipe-card').boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 170, box.y + box.height / 2, { steps: 14 });
    await page.mouse.up();
    await page.getByText('Сохранено в избранное').waitFor({ timeout: 5_000 });
    const afterDrag = await page.getByTestId('swipe-card').locator('h2').first().textContent();
    if (afterDrag === nextTitle) {
      throw new Error('свайп вправо не сменил карточку');
    }
    console.log(`свайп вправо: следующая карточка "${afterDrag}"`);
  }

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
