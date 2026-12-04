# 01. Архитектура

Статус: предложение к согласованию. Основано на §14 ТЗ и решениях из `00-decisions.md`.

## 1. Контекст системы (C4, уровень 1)

```
[Пользователь-соискатель] --Telegram--> [Telegram Client] --initData--> [Стопки Mini App]
[Работодатель] ----------Telegram--> [Telegram Client] --initData--> [Стопки Mini App]
[Модератор/Админ] -----------------браузер-------> [Админ-панель / Стопки]
[Стопки] --HTTPS--> [hh.ru API | SuperJob API | Работа.ру | RSS | Telegram каналы]
[Стопки] --HTTPS--> [LLM-провайдер]
[Стопки] --> [S3-хранилище]
```

Внешние системы, с которыми у платформы есть контракт: Telegram (auth, Mini App, позже платежи), источники вакансий (6–8 живых на этапе 3), LLM-провайдер (опционально), S3.

## 2. Контейнеры (C4, уровень 2)

```mermaid
flowchart LR
  subgraph Client["Клиент"]
    WEB["web — React SPA<br/>Telegram Mini App"]
    ADMIN["admin — веб-панель<br/>(позже, этап 6)"]
  end
  subgraph Server["Docker Compose"]
    API["api — NestJS<br/>HTTP :3000"]
    WORKER["worker — NestJS<br/>BullMQ consumers + scheduler"]
    DB[("PostgreSQL 16")]
    REDIS[("Redis 7")]
    MINIO[("MinIO S3")]
  end
  TG["Telegram Bot API<br/>initData"]
  SRC["Источники вакансий"]
  LLM["LLM-провайдер"]
  WEB -->|/api/v1| API
  API --> DB
  API --> REDIS
  API --> MINIO
  API --> LLM
  API -->|webhook? нет, polling| TG
  WORKER --> DB
  WORKER --> REDIS
  WORKER --> SRC
  WEB -.->|подпись initData| TG
```

`api` и `worker` — один образ с разными командами запуска (`node dist/main.js` / `node dist/worker.js`). Схема БД у них общая, поэтому миграции запускаются отдельным сервисом `migrate` до старта остальных.

## 3. Backend: модули и границы

| Модуль | Ответственность | Публичный интерфейс |
| --- | --- | --- |
| `auth` | Проверка initData, сессии, JWT, роли, dev-вход | `AuthService.verifyTelegram()`, `AuthGuard`, `RolesGuard` |
| `users` | Пользователь, настройки, онбординг-состояние | `UsersService` |
| `profiles` | Профиль, резюме, версии, навыки | `ProfilesService`, `ResumesService` |
| `files` | Загрузка и выдача файлов через S3 | `FilesService` |
| `companies` | Компании, участники, верификация | `CompaniesService` |
| `jobs` | Каталог вакансий, публикация работодателем, статусы | `JobsService`, `JobStatusPolicy` |
| `search` | Полнотекстовый поиск и фильтры | `SearchPort` |
| `feed` | Лента «Стопка»: выдача, свайпы, сигналы | `FeedService` |
| `favorites` | Избранное и заметки | `FavoritesService` |
| `applications` | Отклики, их статусы и подтверждения | `ApplicationsService` |
| `moderation` | Очередь модерации, жалобы, решения | `ModerationService` |
| `sources` | Реестр источников, политики, health | `SourcesService` |
| `ingestion` | Коннекторы, запуск сбора, курсоры | `IngestionService`, `Connector` |
| `normalization` | Приведение к модели, enrichment | `Normalizer` |
| `dedup` | Поиск и слияние дублей | `DedupService` |
| `ranking` | Скоринг и объяснение рекомендаций | `RankingService` |
| `ai` | Оркестратор AI-инструментов и лимитов | `AiService`, `LlmProvider` |
| `entitlements` | Лимиты Free/PRO, проверка прав на сервере | `EntitlementsService` |
| `audit` | Audit log административных действий | `AuditService` |
| `analytics` | События продукта (outbox в Postgres) | `AnalyticsService` |
| `health` | Readiness/liveness, состояние зависимостей | `/health/live`, `/health/ready` |

**Правила зависимостей.** `jobs` не знает про `search`; индексацией занимается отдельный консьюмер. `feed` использует `ranking` и `search`, но не `jobs`-репозиторий напрямую. `ai` не имеет доступа к Prisma-клиенту чужих таблиц — только через сервисные методы. Нарушение правила ловится ревью и, позже, `eslint-plugin-boundaries`.

**Слои внутри модуля:** `*.controller.ts` (HTTP) → `*.service.ts` (бизнес-правила) → `*.repository.ts` (Prisma). DTO — zod-схемы из `packages/shared`, чтобы фронтенд и бэкенд не разъезжались.

## 4. Синхронные и асинхронные потоки

**Синхронно (HTTP):** чтение ленты и поиска, детальная вакансия, избранное, профиль, создание отклика, публикация вакансии.

**Асинхронно (BullMQ):**

```
ingest → normalize → dedup → enrich → index
                    ↘ moderation (если сработали правила)
```

- `ingest`: планировщик ставит задачу на источник, коннектор забирает страницу, пишет `raw_records`, двигает курсор.
- `normalize`: raw → каноническая модель, без сети.
- `dedup`: точные ключи сразу, нечёткие — в очередь кандидатов на слияние.
- `enrich`: навыки, локация, валюта — детерминированные правила; AI только для спорных случаев.
- `index`: обновление `search_vector` (MVP) или OpenSearch (позже).
- `notify`: уведомления по сохранённым поискам (этап 6).

**Идемпотентность.** Ключ задачи = `sha256(source_id + external_id + payload_hash)` для normalize/dedup; повторный запуск не создаёт новых записей. `ingest` идемпотентен по курсору и уникальному `(source_id, external_id)`.

## 5. API

- База: `/api/v1`, JSON, `Content-Type: application/json`.
- Ошибки: `{ "error": { "code": "JOB_NOT_FOUND", "message": "...", "requestId": "...", "details": {...} } }`, HTTP-код соответствует смыслу.
- Пагинация: keyset (`cursor`, `limit`), не offset — лента не «прыгает» при вставках.
- Идемпотентность: заголовок `Idempotency-Key` для `POST /applications`, `POST /jobs`, загрузок.
- Версионирование: путь `/v1`; ломающие изменения — `/v2`, старый живёт согласованный срок.
- OpenAPI: генерируется из декораторов (`@nestjs/swagger` + `nestjs-zod`), отдаётся на `/api/docs` только вне production или под basic-auth.
- Лимиты: per-user и per-IP, в Redis; 429 с `Retry-After`.

Ключевые endpoint'ы MVP:

| Метод | Путь | Назначение |
| --- | --- | --- |
| POST | `/auth/telegram` | обмен initData на токены |
| POST | `/auth/refresh` | ротация refresh-токена |
| POST | `/auth/logout` | отзыв сессии |
| GET | `/me` | профиль, роли, entitlements, состояние онбординга |
| PUT | `/me/onboarding` | должности, локации, формат, зарплата |
| GET | `/feed` | карточки стопки с курсором |
| POST | `/feed/signals` | сохранение/пропуск/просмотр (батч) |
| GET | `/jobs/:id` | детальная вакансия |
| GET | `/search` | поиск с фильтрами |
| GET/POST/DELETE | `/favorites` | избранное |
| PATCH | `/favorites/:jobId` | заметка |
| GET/POST | `/applications` | отклики |
| POST | `/employer/jobs` | создание вакансии |
| GET | `/sources` | (admin) реестр |

## 6. Frontend

**Структура.** `apps/web/src/`:
- `app/` — провайдеры, роутер, layout Mini App;
- `pages/` — `feed`, `search`, `job`, `favorites`, `applications`, `profile`, `ai`, `employer`;
- `features/<domain>/` — хуки и компоненты домена;
- `shared/ui/` — дизайн-система (Button, Card, Sheet, Badge, Skeleton, EmptyState, ErrorState);
- `shared/lib/telegram.ts` — обёртка SDK: `initData`, `themeParams`, `safeArea`, `haptic`, `MainButton`, `BackButton`;
- `shared/api/` — клиент, типы из `packages/shared`.

**Состояние.** Серверное — TanStack Query (staleTime для ленты 60 с, для деталей 5 мин). Локальное — Zustand: позиция в стопке, черновики фильтров, onboarding-шаги. Никакого дублирования серверных данных в сторе.

**Mini App интеграция.** SDK инициализируется до первого рендера; при отсутствии Telegram-контекста (браузер) показывается dev-заглушка с фиктивным initData только при `VITE_DEV_AUTH=1`. Тема: приложение всегда тёмное (Emerald Noir — бренд), `themeParams` используются только для системных элементов.

**Производительность.** Первый экран — каркас < 1.5 с на 4G; карточка ленты — не более 3 сетевых запросов; изображения компаний — `loading="lazy"`, `width/height` заданы (нет layout shift).

## 7. Хранилища и данные

| Хранилище | Что лежит | Политика |
| --- | --- | --- |
| PostgreSQL | пользователи, вакансии, источники, отклики, аудит | ежедневный `pg_dump` в `backups/`, retention 14 дней локально |
| Redis | кеш, очереди, rate limit, replay-ключи | без персистентности для очередей допустимо, но AOF включён |
| MinIO | резюме, логотипы | приватный бакет, lifecycle 365 дней для черновиков |

## 8. Окружения

- **local** — `docker compose up`, `.env.local`, dev-подпись initData, seed-данные (100 источников + 50 демо-вакансий с пометкой `demo`).
- **staging** — позже, тот же compose на VPS + туннель/домен для Telegram.
- **production** — позже, managed Postgres/Redis/S3 или VPS; решение принимается после этапа 3.

**Важно:** демо-данные помечаются `data_origin = 'demo'` и не попадают в выдачу при `DEMO_MODE=false`. Мок не выдаётся за рабочий источник (§21.4 ТЗ).

## 9. Отказоустойчивость

- Ошибка коннектора не роняет воркер: задача уходит в retry с backoff (5 попыток: 1м, 5м, 15м, 1ч, 6ч), затем DLQ и `source.status = degraded`.
- Circuit breaker на источник: 5 ошибок подряд → пауза до следующего окна.
- API не зависит от доступности источников: чтение идёт из БД.
- Graceful shutdown: воркер дорабатывает текущую задачу, затем закрывает соединения.

## 10. Наблюдаемость

- Логи — pino JSON, `requestId` на каждый запрос, PII вырезается (`email`, `phone`, `telegram_user_id` хешируются в логах).
- Метрики (этап 6): длительность сбора по источнику, размер очередей, доля ошибок, свежесть вакансий, p95 API.
- Sentry — по DSN, включается флагом.

## 11. Структура репозитория

```
stopki/
  apps/
    api/            # NestJS: HTTP + модули
    web/            # React + Vite Mini App
  packages/
    shared/         # zod-схемы, типы, константы, токены дизайна
  data/
    sources.seed.json
    demo/jobs.json
  docs/
  infra/
    docker-compose.yml
    Caddyfile
  scripts/
```

## 12. Что осознанно не делаем в MVP

- Микросервисы, Kafka, Kubernetes — преждевременно (ADR-001).
- OpenSearch — за портом, включается на этапе 6 (ADR-003).
- Платёжный провайдер и PRO-биллинг — после проверки правил Telegram (ADR-010).
- Отдельная админ-SPA — на MVP админ-функции живут в API + простые страницы; полноценная панель — этап 6.
- Push-уведомления — этап 6.
