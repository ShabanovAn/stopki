import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (error) => console.log('PAGEERROR:', error.message));
page.on('console', (message) => console.log('CONSOLE', message.type(), message.text().slice(0, 800)));
page.on('requestfailed', (request) => console.log('REQFAIL:', request.url(), request.failure()?.errorText));

await page.goto(process.argv[2] ?? 'http://127.0.0.1:5174/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
console.log('BODY:', (await page.locator('body').innerText()).slice(0, 400));
await browser.close();
