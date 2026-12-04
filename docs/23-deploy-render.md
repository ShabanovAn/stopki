# Деплой на Render

Дата: 4 декабря 2026.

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
