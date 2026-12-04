/**
 * Сквозная проверка S2: онбординг → персональная подборка.
 * Использует установленный Edge через playwright-core, без скачивания браузеров.
 *
 * Запуск: node scripts/e2e-onboarding.mjs http://127.0.0.1:5174/
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const onboardingShot = resolve('docs/assets/s2-onboarding.png');
const feedShot = resolve('docs/assets/s2-feed.png');

await mkdir(dirname(onboardingShot), { recursive: true });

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

  await page.getByText('Кем хотите работать?').waitFor({ timeout: 20_000 });
  await page.screenshot({ path: onboardingShot });
  console.log('step 1: онбординг открыт');

  await page.getByRole('button', { name: 'Frontend Developer' }).click();
  await page.getByRole('button', { name: 'Далее' }).click();

  await page.getByText('Где и в каком формате?').waitFor({ timeout: 5_000 });
  console.log('step 2: формат работы');

  await page.getByRole('button', { name: 'Далее' }).click();
  await page.getByText('Сколько хотите зарабатывать?').waitFor({ timeout: 5_000 });
  console.log('step 3: зарплата');

  await page.getByPlaceholder('150 000').fill('200000');
  await page.getByRole('button', { name: 'Показать подборку' }).click();

  await page.getByText(/вакансий по вашим интересам/).waitFor({ timeout: 20_000 });
  await page.waitForTimeout(700);

  const cards = await page.locator('article').count();
  const firstTitle = await page.locator('article h2').first().textContent();
  const firstScore = await page.locator('article').first().getByText(/%$/).first().textContent();

  await page.screenshot({ path: feedShot });

  console.log(`итог: карточек=${cards}, первая="${firstTitle}" (${firstScore})`);
  console.log(`скриншоты: ${onboardingShot}, ${feedShot}`);

  if (cards === 0) {
    throw new Error('лента пуста после онбординга');
  }
  if (!/Frontend/i.test(firstTitle ?? '')) {
    throw new Error(`первая карточка не соответствует должности: ${firstTitle}`);
  }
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
