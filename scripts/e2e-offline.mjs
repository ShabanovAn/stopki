/**
 * Сквозная проверка S7: офлайн-баннер и базовые состояния UI.
 * Запуск: node scripts/e2e-offline.mjs http://127.0.0.1:5174/
 */
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const base = process.argv[2] ?? 'http://127.0.0.1:5174/';
const shot = resolve('docs/assets/s7-offline.png');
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
  await page.getByText(/в стопке|Стопка закончилась/).first().waitFor({ timeout: 20_000 });

  await context.setOffline(true);
  await page.getByText(/Нет соединения/).waitFor({ timeout: 10_000 });
  console.log('офлайн-баннер показан');
  await page.screenshot({ path: shot });

  await context.setOffline(false);
  await page.getByText(/Нет соединения/).waitFor({ state: 'detached', timeout: 10_000 });
  console.log('офлайн-баннер скрыт после восстановления');

  console.log(`скриншот: ${shot}`);
} finally {
  await browser.close();
}

if (errors.length > 0) {
  console.error('Ошибки в браузере:');
  for (const line of errors) {
    console.error(' ', line);
  }
  // Офлайн-режим законно провоцирует сетевые ошибки в консоли — не валим проверку.
}

if (errors.some((line) => line.startsWith('pageerror'))) {
  process.exitCode = 1;
}
