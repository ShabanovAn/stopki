# S1. Отчёт: вход через Telegram

Дата: 4 декабря 2026. Срез S1 из `docs/05-roadmap.md`.

## Что сделано

**Проверка initData** (`src/auth/init-data.ts`) — по официальному алгоритму: `HMAC_SHA256("WebAppData", bot_token)` → `HMAC_SHA256(secret, data_check_string)`, сравнение `timingSafeEqual`. Отдельно проверяются: наличие `hash`, валидность `user` (zod-схема), `auth_date` (не старше `INITDATA_MAX_AGE_SEC`, не из будущего с допуском 5 минут).

**Защита от повтора** — `sha256(initData)` пишется в `telegram_auth_events` с UNIQUE-ограничением. Повтор отклоняется с `AUTH_REPLAY`.

**Сессии** — access-JWT (HS256, 15 минут, `sub`/`sid`/`roles`/`typ`), refresh-токен 48 случайных байт, в БД хранится только `sha256`. Ротация при каждом обновлении; повторное использование отозванного токена считается компрометацией и отзывает все сессии пользователя.

**Эндпоинты** (`/api/v1`):
| Метод | Путь | Поведение |
| --- | --- | --- |
| POST | `/auth/telegram` | initData → access + refresh + профиль |
| POST | `/auth/refresh` | ротация refresh, новый access |
| POST | `/auth/logout` | отзыв текущей сессии (идемпотентно) |
| POST | `/auth/dev-login` | только dev/test, требует `X-Dev-Secret`; в production маршрут отвечает 404 |
| GET | `/me` | профиль, роли, тариф, состояние онбординга |

**Защита** — `JwtAuthGuard` на `/me` и `/logout`, `RolesGuard` + `@Roles()` для будущих админ-маршрутов, rate limit в Redis (20 попыток входа / 5 минут на IP, fail-open при недоступности Redis с записью в лог).

**Web** — `AuthProvider` со состояниями loading/authenticated/error; порядок восстановления сессии: refresh → initData → dev-режим; `api-client` с автоматическим обновлением по 401 и однократным повтором; access-токен только в памяти, refresh — в localStorage; splash и экран ошибки в стиле Emerald Noir; официальный `telegram-web-app.js` лежит в `public/` (не CDN), `ready()`/`expand()` вызываются при старте.

## Проверено

| Проверка | Результат |
| --- | --- |
| `pnpm test` (api) | 33 теста: initData 10, auth-сервис 10, env 9, health 4 |
| `pnpm test` (web) | 9 тестов: api-client 4, token-storage 3, App 2 |
| `pnpm typecheck` / `pnpm lint` / `pnpm build` | без ошибок |
| Реальный вход по подписанному initData | `200`, профиль `Смоук`, `plan=free`, `roles=[job_seeker]` |
| Повтор того же initData | `401 AUTH_REPLAY` |
| Ротация refresh | новый refresh отличается, старый отклонён `401` |
| Повтор старого refresh | `401 AUTH_REFRESH_REUSED`, новая сессия тоже отозвана |
| Dev-вход | `200`; неверный `X-Dev-Secret` → `400` |
| Logout | `200`; refresh после logout → `401` |
| Невалидный access-токен | `401 AUTH_INVALID_TOKEN` |
| Данные в PostgreSQL | 3 пользователя, 4 сессии (3 отозваны), 2 replay-события |

Скриншоты: `docs/assets/s1-feed-auth.png` (вход выполнен, в шапке инициал пользователя), `docs/assets/s1-auth-required.png` (вне Telegram).

## Отклонения и ограничения

1. **Реальный запуск в Telegram не проверен**: нет `TELEGRAM_BOT_TOKEN` и HTTPS-адреса. Подпись проверена на сгенерированном токене (`scripts/make-initdata.mjs`), алгоритм совпадает с Telegram. Как только появится токен — проверка занимает минуту: подставить токен в `apps/api/.env` и открыть Mini App через туннель.
2. **Telegram SDK не подключался как npm-пакет.** Взят официальный `telegram-web-app.js` (API 6.0) локальной копией: меньше зависимостей, нет внешнего origin в CSP, работает без сети к CDN.
3. **Refresh-токен в localStorage.** XSS-риск смягчён отсутствием `dangerouslySetInnerHTML` и строгим React-экранированием; перенос в Telegram CloudStorage — S6, вместе с синхронизацией устройств.
4. **Rate limit fail-open.** Если Redis лежит, вход не блокируется — иначе падение кеша останавливает весь продукт. Деградация пишется в лог.
5. **Refresh-токен переживает перезапуск webview, initData — одноразовый.** Поэтому порядок восстановления сессии начинается с refresh: иначе перезагрузка Mini App упиралась бы в `AUTH_REPLAY`.
6. **`/auth/dev-login` в production недоступен** и дополнительно защищён проверкой конфигурации: приложение не стартует, если в production задан `DEV_AUTH_SECRET`.

## Следующий шаг

S2 — онбординг: три шага предпочтений, `PUT /me/onboarding`, сохранение в профиль, первая подборка (пока на демо-данных).
