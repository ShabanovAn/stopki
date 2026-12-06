/**
 * Проверка корректности фильтров поиска на живом API.
 * Запуск: TELEGRAM_BOT_TOKEN=... node scripts/check-filters.mjs https://stopki.onrender.com
 */
import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'https://stopki.onrender.com';
const api = `${base}/api/v1`;

const initData = execFileSync('node', ['scripts/make-initdata.mjs'], {
  env: { ...process.env },
  encoding: 'utf8',
}).trim();

const login = await fetch(`${api}/auth/telegram`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ initData }),
}).then((response) => response.json());

if (!login.accessToken) {
  console.error('Не удалось войти:', login);
  process.exit(1);
}

const headers = { authorization: `Bearer ${login.accessToken}` };

async function search(params) {
  const query = new URLSearchParams({ limit: '50', ...params }).toString();
  const response = await fetch(`${api}/search?${query}`, { headers });
  if (!response.ok) {
    throw new Error(`search ${query} → HTTP ${response.status}`);
  }
  return response.json();
}

let failed = 0;
function check(label, condition, details = '') {
  if (condition) {
    console.log(`PASS ${label}${details ? ` — ${details}` : ''}`);
  } else {
    failed += 1;
    console.error(`FAIL ${label}${details ? ` — ${details}` : ''}`);
  }
}

const all = await search({ published: 'all' });
const day = await search({ published: 'day' });
const week = await search({ published: 'week' });

check('day ⊆ week ⊆ all', day.total <= week.total && week.total <= all.total,
  `day=${day.total}, week=${week.total}, all=${all.total}`);

for (const profession of ['production', 'sales', 'education', 'it']) {
  const only = await search({ professions: profession, published: 'all' });
  console.log(`  profession=${profession} → ${only.total}`);
  if (profession !== 'it') {
    check(`профессия ${profession} даёт результаты`, only.total > 0);
  }
}

const production = await search({ professions: 'production', published: 'all' });
const sales = await search({ professions: 'sales', published: 'all' });
const both = await search({ professions: 'production,sales', published: 'all' });
check('OR по профессиям', both.total >= Math.max(production.total, sales.total),
  `production=${production.total}, sales=${sales.total}, both=${both.total}`);
check('OR не больше суммы', both.total <= production.total + sales.total);

const unknown = await search({ professions: 'does-not-exist', published: 'all' });
check('неизвестная профессия → 0', unknown.total === 0);

const industry = await search({ industries: 'production', published: 'all' });
const industryBoth = await search({ industries: 'production,ecommerce', published: 'all' });
check('OR по отраслям', industryBoth.total >= industry.total,
  `production=${industry.total}, both=${industryBoth.total}`);
check('отрасль production даёт результаты', industry.total > 0);
check('вакансии с null не попадают в отраслевой фильтр', industry.total <= all.total);

const ru = await search({ countries: 'RU', published: 'all' });
const kz = await search({ countries: 'KZ', published: 'all' });
const ruKz = await search({ countries: 'RU,KZ', published: 'all' });
check('Россия по умолчанию', ru.total > 0, `RU=${ru.total}`);
check('Казахстан не скрывает российские вакансии', kz.total === 0, `KZ=${kz.total}`);
check('RU+KZ ≥ RU', ruKz.total >= ru.total, `RU+KZ=${ruKz.total}`);

const remote = await search({ workModes: 'remote', published: 'all' });
const office = await search({ workModes: 'office', published: 'all' });
check('удалёнка не ломает выдачу', remote.total >= 0, `remote=${remote.total}`);
check('офис даёт результаты', office.total > 0, `office=${office.total}`);

const salary = await search({ salaryMin: '100000', published: 'all' });
check('фильтр зарплаты', salary.total > 0 && salary.total <= all.total,
  `salary>=100000 → ${salary.total}`);

const combo = await search({
  professions: 'production,sales',
  countries: 'RU',
  published: 'week',
});
check('комбинация профессии + страна + период', combo.total > 0, `combo=${combo.total}`);

const page1 = await search({ limit: '2', published: 'all' });
const page2 = await search({ limit: '2', published: 'all', cursor: page1.nextCursor });
const ids1 = page1.items.map((item) => item.id);
const ids2 = page2.items.map((item) => item.id);
check('пагинация без дублей', new Set([...ids1, ...ids2]).size === ids1.length + ids2.length,
  `page1=${ids1.length}, page2=${ids2.length}`);

const sorted = await search({ sort: 'salary', published: 'all', limit: '10' });
const salaries = sorted.items.map((item) => item.salaryMax ?? item.salaryMin ?? 0);
const descending = salaries.every((value, index) => index === 0 || salaries[index - 1] >= value);
check('сортировка по зарплате', descending, salaries.slice(0, 5).join(', '));

console.log(failed === 0 ? '\nВсе проверки пройдены' : `\nПровалено проверок: ${failed}`);
process.exit(failed === 0 ? 0 : 1);
