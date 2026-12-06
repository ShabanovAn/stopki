# Стопки

**Живой стенд:** https://stopki.onrender.com · бот: @stopki_job_bot

Telegram Mini App для поиска работы: лента вакансий со свайпами, агрегация из разрешённых источников, публикации работодателей, AI-помощник.

Репозиторий создан по PRD/ТЗ «STOPKI_PRD_TZ_full.docx» (версия 1.0, 4 декабря 2026).

## Статус

| Направление | Состояние |
| --- | --- |
| Архитектурные документы | готово (`docs/`) |
| Каркас репозитория, Docker, CI | готово (S0) |
| Telegram-авторизация | готово в dev-режиме (S1); реальный бот — за владельцем |
| Онбординг и первая подборка | готово на демо-данных (S2) |
| Стопка со свайпами и отменой | готово (S3) |
| Поиск с фильтрами и сортировками | готово (S4) |
| Избранное с заметками | готово (S5) |
| Детальная вакансия и отклики | готово (S6) |
| Дизайн-система и состояния | готово (S7) |
| Реестр источников и конвейер | Trudvsem и Telegram — живой доступ, hh — фикстуры (S13, S15) |
| Добавление источников без деплоя | admin-API + Telegram-коннектор (S15); RSS/JSON — далее |
| Отклики с документами | backend готов (S14); UI — далее |
| Счётчик откликов | только в детальной, только наши отклики (S15) |
| Сырой текст источников | сохраняется в `raw_records.raw_text` (S13) |
| Деплой на Render | подготовлен `render.yaml` и single-origin режим (S13) |
| Кабинет работодателя и модерация | готово (S9) |
| AI-помощник и резюме | DeepSeek подключён, ключ в секретах Render (S10) |
| PRO и лимиты | готово (S11); платежи — после правил Telegram |
| Масштаб: поиск, метрики, нагрузка, бэкапы | готово (S12) |
| UI Emerald Noir | все экраны MVP, включая кабинет работодателя и AI |

## Требования

- **Node.js 24 LTS** (проверено на 24.23.0). На Node 20 проект не запустится: Vite 8 и Prisma 7 требуют 20.19+.
- pnpm 10+ (проверено на 12.23.0).
- Docker Desktop с Docker Compose v2.

Если Node 24 ещё не установлен: `winget install OpenJS.NodeJS.LTS` или [nodejs.org](https://nodejs.org). Версия зафиксирована в `.nvmrc`.

### Если Docker Hub недоступен

Из некоторых сетей `docker pull` к Docker Hub падает с TLS/EOF. Образы Postgres и Redis можно взять через публичное зеркало:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/pull-images.ps1
```

Скрипт тянет `mirror.gcr.io/library/postgres:16-alpine` и `redis:7-alpine`, затем перетегирует их под имена из compose. MinIO (профиль `files`) в зеркале отсутствует — он понадобится позже, для загрузки резюме.

## Быстрый старт

```bash
pnpm install
cp apps/api/.env.example apps/api/.env

docker compose -f infra/docker-compose.yml up -d   # postgres, redis, minio
pnpm db:migrate                                    # схема Prisma
pnpm db:seed                                       # тарифы free/pro

pnpm dev                                           # API :3000, web :5173
```

Проверка:

```bash
curl http://127.0.0.1:3000/api/health/ready
```

Порты инфраструктуры выбраны нестандартными (55432, 56379, 59000), чтобы не конфликтовать с локальными Postgres/Redis других проектов.

Полный стек в контейнерах:

```bash
docker compose -f infra/docker-compose.yml --profile app up --build
```

## Как выглядит сейчас

![Онбординг](docs/assets/s2-onboarding.png)

![Лента](docs/assets/s2-feed.png)

![Стопка](docs/assets/s3-stack.png)

![Поиск](docs/assets/s4-search.png)

![Избранное](docs/assets/s5-favorites.png)

![Вакансия](docs/assets/s6-job.png)

![Офлайн-состояние](docs/assets/s7-offline.png)

![Кабинет работодателя](docs/assets/s9-employer.png)

![AI-помощник](docs/assets/s10-ai.png)

![Тариф и лимиты](docs/assets/s11-plan.png)

## Вход

- **В Telegram** — приложение читает `initData` и отправляет его на `POST /api/v1/auth/telegram`; подпись проверяется на сервере. Нужен `TELEGRAM_BOT_TOKEN` в `apps/api/.env` и HTTPS-адрес Mini App (для локальной проверки — туннель cloudflared/ngrok).
- **В браузере** — скопируйте `apps/web/.env.example` в `apps/web/.env.development.local`, поднимите API и web, откройте `http://localhost:5173`. Вход пойдёт через `POST /api/v1/auth/dev-login` с секретом `DEV_AUTH_SECRET` (только development/test).
- **Без конфигурации** — приложение показывает экран «Откройте приложение в Telegram», в сеть не ходит.

Access-токен живёт 15 минут и хранится только в памяти, refresh — 30 дней с ротацией. Повторное использование отозванного refresh отзывает все сессии пользователя.

## API

| Метод | Путь | Назначение |
| --- | --- | --- |
| GET | `/api/health/live`, `/api/health/ready` | проверка процесса и зависимостей |
| POST | `/api/v1/auth/telegram` | вход по Telegram initData |
| POST | `/api/v1/auth/refresh` | ротация сессии |
| POST | `/api/v1/auth/logout` | выход |
| POST | `/api/v1/auth/dev-login` | вход без Telegram (dev/test) |
| GET | `/api/v1/me` | профиль и состояние онбординга |
| GET | `/api/v1/me/onboarding` | предпочтения соискателя |
| PUT | `/api/v1/me/onboarding` | сохранить предпочтения |
| GET | `/api/v1/feed` | стопка вакансий с % соответствия и курсором |
| POST | `/api/v1/feed/signals` | решения по карточкам (`save`/`skip`) |
| DELETE | `/api/v1/feed/signals/:jobId` | отмена решения |
| GET | `/api/v1/search` | поиск с фильтрами и сортировками |
| GET/POST/DELETE/PATCH | `/api/v1/favorites` | избранное и заметки |
| GET | `/api/v1/jobs/:id` | детальная вакансия |
| POST | `/api/v1/jobs/:id/apply` | отклик (внутренний или переход) |
| GET | `/api/v1/applications` | история откликов |
| GET | `/api/v1/admin/sources` | реестр источников и здоровье (нужен `X-Admin-Token`) |
| POST | `/api/v1/admin/sources/:id/run` | прогон сбора (dry-run или реальный, синхронно/в очередь) |
| GET/POST | `/api/v1/employer/companies` | компания работодателя |
| GET/POST | `/api/v1/employer/jobs` | вакансии работодателя |
| GET | `/api/v1/admin/moderation/queue` | очередь модерации (нужен `X-Admin-Token`) |
| GET/POST | `/api/v1/resumes` | резюме и версии |
| GET | `/api/v1/ai/usage` | лимит AI по тарифу |
| POST | `/api/v1/ai/resume/parse`, `/ai/resume/adapt`, `/ai/cover-letter` | AI-черновики |
| GET | `/api/v1/me/entitlements` | тариф, лимиты и использование |

## Структура

```
apps/api          NestJS: HTTP API, модули домена, Prisma
apps/web          React + Vite: Telegram Mini App
packages/shared   zod-схемы, типы API, дизайн-токены
data              сиды источников и демо-данные
docs              архитектура, данные, угрозы, план
infra             docker compose, Dockerfile, nginx
```

## Документация

1. [Решения и допущения](docs/00-decisions.md)
2. [Архитектура](docs/01-architecture.md)
3. [Модель данных и ERD](docs/02-data-model.md)
4. [Платформа источников](docs/03-source-platform.md)
5. [Модель угроз](docs/04-threat-model.md)
6. [План реализации](docs/05-roadmap.md)
7. [Открытые вопросы](docs/06-open-questions.md)
8. [UX-спецификация](docs/07-ux-spec.md)
9. [Отчёт S0](docs/08-s0-report.md)
10. [Отчёт S1](docs/09-s1-report.md)
11. [Отчёт S2](docs/10-s2-report.md)
12. [Отчёт S3](docs/11-s3-report.md)
13. [Отчёт S4](docs/12-s4-report.md)
14. [Отчёт S5](docs/13-s5-report.md)
15. [Отчёт S6](docs/14-s6-report.md)
16. [Отчёт S7](docs/15-s7-report.md)
17. [Отчёт S8](docs/16-s8-report.md)
18. [Отчёт S9](docs/17-s9-report.md)
19. [Отчёт S10](docs/18-s10-report.md)
20. [Отчёт S11](docs/19-s11-report.md)
21. [Отчёт S12](docs/20-s12-report.md)
22. [Итог MVP и что осталось владельцу](docs/21-mvp-final.md)
23. [Отчёт S13: Trudvsem и подготовка деплоя](docs/22-s13-report.md)
24. [Деплой на Render](docs/23-deploy-render.md)
25. [Полное ТЗ v2.0](docs/24-full-tz.md)
26. [Отчёты S14–S15](docs/25-s14-s15-report.md)
27. [Журнал работ](docs/26-worklog.md)
28. [Бэклог](docs/27-backlog.md)
29. [План завершения](docs/28-plan.md)
30. [Дайджест: инструкция](docs/29-digest-runbook.md)

## Команды

| Команда | Что делает |
| --- | --- |
| `pnpm dev` | shared (watch) + API + web параллельно |
| `pnpm build` | сборка всех пакетов |
| `pnpm test` | unit-тесты (vitest) |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` по пакетам |
| `pnpm db:migrate` | миграции Prisma |
| `pnpm db:seed` | сиды (тарифы) |
| `pnpm infra:up` / `infra:down` | инфраструктура в Docker |

## Эксплуатация

```bash
node scripts/loadtest.mjs http://127.0.0.1:3000 10 10   # RPS и перцентили
node scripts/acceptance.mjs http://127.0.0.1:3000       # сквозная приёмка MVP
powershell -File scripts/backup.ps1                     # дамп в backups/
powershell -File scripts/restore-test.ps1               # проверка восстановления
```

Метрики в формате Prometheus: `GET /api/metrics` с заголовком `X-Admin-Token` (счётчики HTTP и гейджи по вакансиям, источникам, пользователям, откликам).

## Принципы

- Сначала надёжный сценарий и качественный поток вакансий, затем масштаб и AI (§24 ТЗ).
- Данные источника не перезаписываются; у каждого факта есть происхождение.
- Отклик не считается отправленным без подтверждения.
- Свайп ускоряет, но никогда не является единственным способом действия.
- 100 000+ — предел архитектуры реестра, а не число работающих парсеров.





