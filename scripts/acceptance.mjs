/**
 * Финальная приёмка MVP на чистой базе: сквозной сценарий по HTTP.
 * Запуск: node scripts/acceptance.mjs http://127.0.0.1:3001 http://127.0.0.1:3001/api/v1
 */
const apiRoot = process.argv[2] ?? 'http://127.0.0.1:3000';
const api = process.argv[3] ?? `${apiRoot}/api/v1`;
const adminToken = process.env.ADMIN_TOKEN ?? 'local-admin-token-16-symbols';

let failures = 0;
let stepNo = 0;

function check(condition, label) {
  stepNo += 1;
  if (condition) {
    console.log(`PASS ${stepNo}. ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL ${stepNo}. ${label}`);
  }
}

async function request(method, path, { token, body, headers = {}, raw = false } = {}) {
  const response = await fetch(`${api}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (raw) {
    return { status: response.status, text: await response.text() };
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

async function devLogin(telegramUserId, firstName) {
  const result = await request('POST', '/auth/dev-login', {
    headers: { 'x-dev-secret': 'local-development-secret' },
    body: { telegramUserId, firstName },
  });
  check(result.status === 200 && result.data?.accessToken, `вход dev-пользователя ${firstName}`);
  return result.data;
}

// 1. Соискатель: вход и онбординг
const seeker = await devLogin(900000001, 'Приёмка');
const seekerToken = seeker.accessToken;

const before = await request('GET', '/me/onboarding', { token: seekerToken });
check(before.status === 200 && before.data?.completed === false, 'онбординг ещё не пройден');

const onboarding = await request('PUT', '/me/onboarding', {
  token: seekerToken,
  body: {
    titles: ['Frontend Developer'],
    workModes: ['remote'],
    salaryMin: 150000,
    salaryCurrency: 'RUB',
    skills: ['React', 'TypeScript'],
  },
});
check(onboarding.status === 200 && onboarding.data?.completed === true, 'онбординг сохранён');

// 2. Стопка и сигналы
const feed = await request('GET', '/feed?limit=10', { token: seekerToken });
const feedJobs = feed.data?.items ?? [];
check(feed.status === 200 && feedJobs.length >= 3, 'лента вернула карточки');
check((feedJobs[0]?.matchScore ?? 0) > 0, 'у первой карточки есть % соответствия');

const saved = feedJobs[0];
const skipped = feedJobs[1];
const signals = await request('POST', '/feed/signals', {
  token: seekerToken,
  body: {
    signals: [
      { jobId: saved.id, kind: 'save' },
      { jobId: skipped.id, kind: 'skip' },
    ],
  },
});
check(signals.status === 201 || signals.status === 200, 'сигналы сохранения и пропуска приняты');

const favorites = await request('GET', '/favorites', { token: seekerToken });
check(favorites.data?.total === 1 && favorites.data.items[0].id === saved.id, 'сохранённая вакансия в избранном');

const feedAfter = await request('GET', '/feed?limit=10', { token: seekerToken });
const idsAfter = new Set((feedAfter.data?.items ?? []).map((job) => job.id));
check(!idsAfter.has(saved.id) && !idsAfter.has(skipped.id), 'решённые карточки не повторяются в ленте');

// 3. Поиск и детальная вакансия
const search = await request('GET', '/search?q=frontend&limit=5', { token: seekerToken });
check(search.status === 200 && (search.data?.total ?? 0) > 0, 'поиск нашёл вакансии');

const detail = await request('GET', `/jobs/${saved.id}`, { token: seekerToken });
check(detail.status === 200 && detail.data?.isFavorite === true, 'детальная вакансия учитывает избранное');
check(detail.data?.sourceUrl !== undefined, 'у вакансии есть информация об источнике');

const view = await request('POST', `/jobs/${saved.id}/view`, { token: seekerToken });
check(view.status === 200 || view.status === 201, 'просмотр зафиксирован');

// 4. Внешний отклик и ручное подтверждение
const externalApply = await request('POST', `/jobs/${saved.id}/apply`, { token: seekerToken, body: {} });
check(
  externalApply.status === 201 || externalApply.status === 200,
  'внешний отклик создан',
);
check(
  externalApply.data?.application?.status === 'redirected' &&
    externalApply.data?.application?.confirmedAt === null &&
    typeof externalApply.data?.redirectUrl === 'string',
  'внешний отклик не выдаёт себя за отправленный',
);
const confirm = await request('POST', `/applications/${externalApply.data.application.id}/confirm-manual`, {
  token: seekerToken,
});
check(confirm.data?.status === 'sent' && confirm.data?.confirmationSource === 'user_manual', 'ручное подтверждение сработало');

// 5. Работодатель: компания, вакансия, модерация
const employer = await devLogin(900000002, 'Компания Приёмки');
const employerToken = employer.accessToken;

const company = await request('POST', '/employer/companies', {
  token: employerToken,
  body: { name: 'Приёмочная Компания', description: 'Проверка сквозного сценария' },
});
check(company.status === 201 || company.status === 200, 'компания создана');

const vacancy = await request('POST', '/employer/jobs', {
  token: employerToken,
  body: {
    title: 'Frontend Developer',
    description:
      'Приёмочная вакансия: интерфейсы на React и TypeScript, дизайн-система, удалённый формат работы.',
    salaryMin: 200000,
    salaryMax: 280000,
    salaryCurrency: 'RUB',
    city: 'Москва',
    workMode: 'remote',
    employmentType: 'full_time',
    experienceLevel: 'middle',
    skills: ['React', 'TypeScript'],
  },
});
check(vacancy.data?.status === 'pending_moderation', 'вакансия ушла на модерацию');

const queue = await request('GET', '/admin/moderation/queue', {
  headers: { 'x-admin-token': adminToken },
});
check((queue.data?.items ?? []).some((item) => item.id === vacancy.data?.id), 'вакансия в очереди модерации');

const approved = await request('POST', `/admin/moderation/${vacancy.data.id}/approve`, {
  headers: { 'x-admin-token': adminToken },
});
check(approved.data?.status === 'active', 'модератор одобрил вакансию');

const publicVacancy = await request('GET', `/jobs/${vacancy.data.id}`, { token: seekerToken });
check(publicVacancy.data?.ownerType === 'platform' && publicVacancy.data?.status === 'active', 'вакансия видна соискателю');

const internalApply = await request('POST', `/jobs/${vacancy.data.id}/apply`, {
  token: seekerToken,
  body: {},
});
check(
  internalApply.data?.application?.status === 'sent' &&
    internalApply.data?.application?.confirmationSource === 'platform',
  'внутренний отклик подтверждён платформой',
);

const employerApplications = await request('GET', `/employer/jobs/${vacancy.data.id}/applications`, {
  token: employerToken,
});
check(
  employerApplications.data?.total === 1 &&
    employerApplications.data.items[0].applicantFirstName === 'Приёмка',
  'работодатель видит отклик и имя соискателя',
);

// 6. AI-помощник и лимиты
const resume = await request('POST', '/resumes', {
  token: seekerToken,
  body: {
    title: 'Резюме приёмки',
    text: 'Frontend-разработчик, 5 лет опыта. React, TypeScript, дизайн-системы, финансы. Образование: МГУ.',
  },
});
check(resume.status === 201 || resume.status === 200, 'резюме создано');

const aiDraft = await request('POST', '/ai/cover-letter', {
  token: seekerToken,
  body: { jobId: saved.id, tone: 'деловой' },
});
check(aiDraft.data?.provider === 'mock' && typeof aiDraft.data?.text === 'string', 'AI вернул черновик');

const aiVersion = await request('POST', `/resumes/${resume.data.resume.id}/versions`, {
  token: seekerToken,
  body: { text: aiDraft.data.text, origin: 'ai', aiRunId: aiDraft.data.runId },
});
check(aiVersion.data?.versionNo === 2 && aiVersion.data?.origin === 'ai', 'AI-черновик сохранён новой версией');

const entitlements = await request('GET', '/me/entitlements', { token: seekerToken });
check(entitlements.data?.plan === 'free' && entitlements.data?.usage.aiUsed >= 1, 'лимиты и использование доступны');

// 7. Метрики (вне версии API)
const metricsResponse = await fetch(`${apiRoot}/api/metrics`, {
  headers: { 'x-admin-token': adminToken },
});
const metricsText = await metricsResponse.text();
check(
  metricsResponse.status === 200 && metricsText.includes('stopki_http_requests_total'),
  'метрики отдаются в Prometheus-формате',
);

console.log('');
if (failures > 0) {
  console.error(`Приёмка провалена: ${failures} из ${stepNo} проверок`);
  process.exitCode = 1;
} else {
  console.log(`Приёмка пройдена: ${stepNo} проверок, 0 ошибок`);
}
