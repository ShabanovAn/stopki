import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const url = process.argv[2] ?? 'http://127.0.0.1:5174/';
const out = resolve(process.argv[3] ?? 'docs/assets/s0-feed.png');
const width = Number(process.argv[4] ?? 390);
const height = Number(process.argv[5] ?? 844);

await mkdir(dirname(out), { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'ru-RU',
    colorScheme: 'dark',
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    dpr: window.devicePixelRatio,
  }));

  await page.screenshot({ path: out, fullPage: false });
  console.log(JSON.stringify({ url, out, width, height, ...metrics }));
} finally {
  await browser.close();
}
