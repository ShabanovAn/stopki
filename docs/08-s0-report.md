# S0. Отчёт о фундаменте

Дата: 4 декабря 2026. Срез S0 из `docs/05-roadmap.md`.

## Что сделано

**Репозиторий** — pnpm-монорепо: `apps/api`, `apps/web`, `packages/shared`. TypeScript strict, ESLint 10 (flat config), Prettier, EditorConfig, `.nvmrc` (Node 24), CI на GitHub Actions.

**API** — NestJS 12 + Express, Prisma 6.19:
- `/api/health/live` — процесс жив, версия и uptime;
- `/api/health/ready` — проверка PostgreSQL (`SELECT 1`) и Redis (`PING`), таймаут 2 с на проверку, ответ 503 при деградации;
- конфигурация через zod: приложение не стартует без `DATABASE_URL`/`REDIS_URL`, в production требует `TELEGRAM_BOT_TOKEN` и запрещает `DEV_AUTH_SECRET`;
- Prisma-схема identity: `users`, `user_roles`, `auth_sessions`, `telegram_auth_events`, `plans`, `user_entitlements`;
- сиды тарифов `free` и `pro` с лимитами.

**Воркер** — отдельный процесс с тем же кодом: Nest-контекст, BullMQ-воркер на очереди `system`, graceful shutdown.

**Web** — React 19 + Vite 8 + Tailwind 4, дизайн-токены Emerald Noir (тёмный фон `#050907`, изумрудный `#00C982`, золото `#D6B66C`), оболочка Mini App: шапка, таб-бар из пяти разделов, экран «Стопка» с каркасом карточки и честной пометкой «данные не подключены». Safe area и `prefers-reduced-motion` учтены.

**Инфраструктура** — Docker Compose: PostgreSQL 16 (порт 55432), Redis 7 (56379), MinIO (59000/59001, профиль `files`). Порты нестандартные, чтобы не конфликтовать с локальными сервисами. Образы API/воркера и web собираются из `infra/*.Dockerfile`.

## Проверено

| Проверка | Результат |
| --- | --- |
| `pnpm typecheck` | 3 пакета — без ошибок |
| `pnpm lint` | 0 ошибок, 0 предупреждений |
| `pnpm test` | 19 тестов зелёные (shared 6, api 11, web 2) |
| `pnpm build` | shared + api + web (291 КБ JS, 92 КБ gzip) |
| `pnpm db:migrate` | миграция `init` применена к PostgreSQL 16 |
| `pnpm db:seed` | тарифы `free`, `pro` в БД |
| `GET /api/health/live` | `{"status":"ok","version":"0.1.0"}` |
| `GET /api/health/ready` | `ok`, db 19 мс, redis 2 мс |
| Redis остановлен | `503`, `checks.redis.status = error` |
| Redis запущен | `200`, `ok` |
| Воркер | слушает очередь `system`, лог подтверждён |
| Web | HTTP 200, скриншот 390×844 без горизонтального скролла |

Скриншот оболочки: `docs/assets/s0-feed.png`.

## Отклонения и известные ограничения

1. **Node 24 вместо 20.** Системный Node 20.18 не подходит: Vite 8, Prisma 6.19 и Vitest 5 требуют 20.19+/22.12+. Установлен переносимый Node 24.23.0 в `C:\Users\admin\.local\node`, версия зафиксирована в `.nvmrc` и `engines`. Системный Node не менялся.
2. **Docker Hub недоступен из сети.** `docker pull` падает с TLS/EOF. Образы Postgres и Redis получены через `mirror.gcr.io` и перетегированы (`scripts/pull-images.ps1`). MinIO в зеркале отсутствует, поэтому профиль `files` отключён по умолчанию; хранилище файлов понадобится к срезу S2 и будет решено отдельно.
3. **Prisma 6, не 7/8.** В реестре `latest` для `prisma` указывает на `8.0.0-rc.40`, стабильная ветка — 6.19.3. Взята стабильная: RC в фундаменте проекта не нужен.
4. **`package.json#prisma` помечен deprecated.** Prisma предупреждает о переходе на `prisma.config.ts` к версии 7. Миграция — вместе с обновлением Prisma, не сейчас.
5. **Сквозной e2e (Playwright + Nest testing) не настроен.** Для S0 хватает unit-тестов; DI-тесты Nest потребуют SWC-плагина (emitDecoratorMetadata) — это часть S1.
6. **Мобильное меню и экраны кроме «Стопки»** — заглушки: роутер отдаёт ленту на любой путь до появления экранов S2–S6.

## Следующий шаг

S1 — вход через Telegram: проверка `initData` на сервере, сессии, `/me`, dev-режим для браузера, тесты подписи и повторов.
