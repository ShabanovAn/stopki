# Деплой на Render

Дата: 4 декабря 2026. Статус: **развёрнуто**.

- Сервис: https://stopki.onrender.com
- Render service id: `srv-dc9fgfnlot8c73c6lrlg`, план free, регион Frankfurt
- Репозиторий: https://github.com/ShabanovAn/stopki (ветка `master`)
- База: Render Postgres `stopki-db`, подключение по Internal URL

## Что проверено на живом сервисе

| Проверка | Результат |
| --- | --- |
| `GET /api/health/live` | `200 {"status":"ok"}` |
| `GET /api/health/ready` | `200`, БД `ok`, Redis `skipped` |
| `GET /` и SPA-роуты | `200 text/html` |
| `POST /api/v1/auth/dev-login` | `404` (production) |
| Вход по реальному `initData` | `200`, пользователь создан |
| Лента | живые вакансии Trudvsem, % соответствия |
| Trudvsem ingest | 50 создано, 0 ошибок |
| AI (DeepSeek) | письмо 926 символов, `deepseek-flash` |

## Сборка, которая работает

```
build: corepack enable && pnpm install --frozen-lockfile
       && pnpm --filter @stopki/api db:generate && pnpm build
start: pnpm --filter @stopki/api db:deploy && node apps/api/dist/main.js
```

`db:generate` обязателен: без него `@prisma/client` не сгенерирован и сборка API падает.
`packageManager` в корневом `package.json` фиксирует pnpm для corepack.

## Переменные Render

`APP_ENV=production`, `DEMO_MODE=false`, `HH_FIXTURES=false`, `NODE_VERSION=24`,
`SERVE_WEB=true`, `WEB_DIST=apps/web/dist`, `REDIS_URL=` (пусто),
`AI_PROVIDER=openai`, `AI_BASE_URL=https://api.deepseek.com/v1`,
`AI_MODEL=deepseek-flash`, `AI_MAX_OUTPUT_TOKENS=8000`, `AI_TIMEOUT_MS=120000`,
`DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `JWT_SECRET`, `ADMIN_API_TOKEN`, `CORS_ORIGINS=https://stopki.onrender.com`.

## Вход в Mini App

Основной путь — вебхук бота: пользователь открывает @stopki_job_bot, отправляет `/start`
и получает сообщение с inline-кнопкой **«Найти работу»**, открывающей Mini App.

- Вебхук: `POST /api/v1/bot/webhook/:secret`, секрет в пути сравнивается constant-time.
- Регистрация из облака: `POST /api/v1/admin/bot/webhook` с `X-Admin-Token` — Telegram API
  вызывает сам Render, потому что из локальной сети `api.telegram.org` недоступен.
- Проверка: `GET /api/v1/admin/bot/webhook` → `has_custom_certificate false`,
  `pending_update_count 0`, `url` указывает на наш вебхук.

BotFather (опционально): `/mybots` → `stopki_job_bot` → **Bot Settings → Menu Button →
Configure menu button** → URL `https://stopki.onrender.com/`, текст «Найти работу».
После этого появится постоянная кнопка и ссылка `t.me/stopki_job_bot/app`.

Через Bot API `setChatMenuButton` кнопка не закрепилась: бот отвечает
`has_main_web_app: false`, пока Mini App не настроен в BotFather. Поэтому вход через `/start`
сделан основным.

## Ограничения текущего стенда

- Free web-сервис засыпает без трафика: первый запрос после простоя до минуты.
- Free Postgres живёт 30 дней; затем нужен платный план или внешняя база.
- Redis не подключён: лимиты fail-open, очередь сбора отключена.
- Токен бота и ключ DeepSeek засвечены в переписке — перед публичным запуском перевыпустить.
- Только Trudvsem; Telegram- и SuperJob-коннекторы ещё не реализованы.
- Модерация работает через API, админ-панели нет.


## Что готово

- `render.yaml` — Blueprint: один web-сервис (API + собранный web на одном домене) и Postgres.
- API умеет раздавать SPA: `SERVE_WEB=true`, `WEB_DIST=apps/web/dist`; `/api/*` не перехватывается.
- Redis опционален: без `REDIS_URL` лимиты работают fail-open, очередь сбора отключена, `/api/health/ready` показывает `redis: skipped`, а общий статус остаётся `ok`.
- В production `.env` не читается: настройки приходят только из окружения (проверено: `APP_ENV=production` + отсутствие файла).
- Стартовая команда применяет миграции: `pnpm --filter @stopki/api db:deploy`.

## Что нужно от владельца

1. **GitHub-репозиторий** (пустой) и токен с правом push либо приглашение в коллабораторы. Без него Render не соберёт код: у локального репозитория нет remote.
2. **Postgres на Render**: либо дать ключ с правами на базы, либо создать базу в панели и прислать `DATABASE_URL` (internal connection string).
3. **Токен бота** вписать в панели Render в переменную `TELEGRAM_BOT_TOKEN` (не в git).

## Порядок

```bash
# 1. Push в GitHub
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin master

# 2. Blueprint в Render: New → Blueprint → выбрать репозиторий
#    Render создаст stopki + stopki-db по render.yaml

# 3. Вписать TELEGRAM_BOT_TOKEN в Environment сервиса
# 4. После первого деплоя проверить
curl -s https://<service>.onrender.com/api/health/live
curl -s https://<service>.onrender.com/api/health/ready
curl -s -o /dev/null -w "%{http_code}" https://<service>.onrender.com/          # 200, html
curl -s -o /dev/null -w "%{http_code}" -X POST https://<service>.onrender.com/api/v1/auth/dev-login  # 404
```

## BotFather / Mini App

Кнопку Mini App можно поставить через Bot API, без ручных действий в BotFather:

```bash
curl -X POST "https://api.telegram.org/bot<TOKEN>/setChatMenuButton" \
  -H "content-type: application/json" \
  -d '{"menu_button":{"type":"web_app","text":"Найти работу","web_app":{"url":"https://<service>.onrender.com/"}}}'
```

Требования: HTTPS, тот же домен для всех страниц Mini App, без редиректов на другой origin.

## Наполнение после деплоя

```bash
# список источников и прогон Trudvsem (открытые данные, без ключа)
curl -s -H "x-admin-token: $ADMIN_API_TOKEN" https://<service>.onrender.com/api/v1/admin/sources
curl -s -X POST -H "x-admin-token: $ADMIN_API_TOKEN" -H "content-type: application/json" \
  -d '{"dryRun":false}' https://<service>.onrender.com/api/v1/admin/sources/<trudvsem-id>/run
```

Первый прогон создаёт до 50 живых вакансий; курсор источника хранится в БД, повторный прогон идёт со следующей страницы.

## Ограничения бесплатного тарифа Render

- Web-сервис засыпает без трафика: первый запрос после простоя дольше обычного.
- Free Postgres живёт ограниченное время (у Render — 30 дней), затем нужен платный план или внешняя база.
- Redis не разворачиваем: для MVP он не критичен.
- `*.onrender.com` — тестовый домен; до публичного запуска нужен свой домен, иначе ссылка в BotFather изменится.
