/**
 * Локальный нагрузочный прогон MVP-эндпоинтов.
 * Запуск: node scripts/loadtest.mjs http://127.0.0.1:3000 10 10
 */
const base = process.argv[2] ?? 'http://127.0.0.1:3000';
const concurrency = Number(process.argv[3] ?? 10);
const durationSec = Number(process.argv[4] ?? 10);

const login = await fetch(`${base}/api/v1/auth/dev-login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-dev-secret': 'local-development-secret' },
  body: JSON.stringify({ telegramUserId: 123456789, firstName: 'Разработчик' }),
}).then((response) => response.json());

const endpoints = [
  '/api/v1/feed?limit=10',
  '/api/v1/search?q=frontend&limit=10',
  '/api/v1/me',
  '/api/v1/me/entitlements',
];

const latencies = [];
const statuses = new Map();
let errors = 0;
const deadline = Date.now() + durationSec * 1000;

async function worker() {
  let index = 0;
  while (Date.now() < deadline) {
    const path = endpoints[index % endpoints.length];
    index += 1;
    const started = performance.now();
    try {
      const response = await fetch(`${base}${path}`, {
        headers: { authorization: `Bearer ${login.accessToken}` },
      });
      const elapsed = performance.now() - started;
      latencies.push(elapsed);
      const key = `${response.status}`;
      statuses.set(key, (statuses.get(key) ?? 0) + 1);
      if (!response.ok) {
        errors += 1;
      }
      await response.arrayBuffer();
    } catch {
      errors += 1;
      const elapsed = performance.now() - started;
      latencies.push(elapsed);
      statuses.set('network_error', (statuses.get('network_error') ?? 0) + 1);
    }
  }
}

const startedAt = Date.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
const elapsedSec = (Date.now() - startedAt) / 1000;

const sorted = [...latencies].sort((a, b) => a - b);
const percentile = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;
const round = (value) => Math.round(value * 10) / 10;

console.log(
  JSON.stringify(
    {
      url: base,
      concurrency,
      durationSec: Math.round(elapsedSec),
      requests: sorted.length,
      rps: round(sorted.length / elapsedSec),
      statuses: Object.fromEntries(statuses),
      errors,
      errorRate: round((errors / Math.max(1, sorted.length)) * 100),
      p50: round(percentile(50)),
      p95: round(percentile(95)),
      p99: round(percentile(99)),
    },
    null,
    2,
  ),
);

if (errors > sorted.length * 0.05) {
  process.exitCode = 1;
}
