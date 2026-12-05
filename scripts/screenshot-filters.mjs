import { chromium } from 'playwright-core';

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  telegramUserId: '123456789',
  username: 'demo',
  firstName: 'Алексей',
  lastName: null,
  languageCode: 'ru',
  roles: ['job_seeker'],
  plan: 'free',
  onboardingCompleted: true,
};

const job = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Senior Frontend Developer',
  company: 'Стопки Технологии',
  salaryMin: 250000,
  salaryMax: 320000,
  salaryCurrency: 'RUB',
  city: 'Москва',
  workMode: 'remote',
  employmentType: 'full_time',
  experienceLevel: 'senior',
  skills: ['React', 'TypeScript'],
  publishedAt: new Date().toISOString(),
  matchScore: 86,
  matchReasons: ['совпадает должность'],
  isFavorite: false,
  premium: false,
  sourceName: 'Работа России',
};

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ru-RU',
  colorScheme: 'dark',
});
const page = await context.newPage();

await page.route('**/api/v1/**', async (route) => {
  const url = route.request().url();
  if (url.includes('/auth/dev-login') || url.includes('/auth/refresh')) {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ accessToken: 'token', refreshToken: 'refresh', user }),
    });
  }
  if (url.includes('/search')) {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [job], total: 1, nextCursor: null }),
    });
  }
  if (url.includes('/me/entitlements')) {
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        plan: 'free',
        planName: 'Free',
        limits: { aiRequestsPerMonth: 10, favorites: 100, resumeVersions: 2, savedSearches: 3, advancedFilters: false },
        usage: { aiUsed: 0, favorites: 0, resumeVersions: 0, savedSearches: 0 },
        validUntil: null,
      }),
    });
  }
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ items: [], total: 0, nextCursor: null }),
  });
});

await page.goto('http://127.0.0.1:5173/search', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Фильтры/ }).click();
await page.getByText('Формат работы').waitFor({ timeout: 10000 });
await page.screenshot({ path: 'docs/assets/filters-redesign.png' });
console.log('screenshot saved');
await browser.close();
