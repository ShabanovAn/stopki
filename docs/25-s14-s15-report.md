# 25. Отчёты S14–S15: отклики с документами и управляемые источники

Дата: 5 декабря 2026. Живой стенд: https://stopki.onrender.com. Коммит: `185c6b7`, деплой `dep-dca4k7qvcj2c73den6j0`.

## S14. Отклики с документами

**Модель**
- `cover_letters`: сохранённые письма (title, text).
- `applications`: `resume_id`, `cover_letter_id`, `source_url`, `redirected_at`, `employer_viewed_at`.
- `ApplicationStatus`: добавлены `viewed`, `invited`, `rejected`, `hired`.
- `jobs`: `contact_telegram`, `contact_email` — под контакты HR.

**API**
- `GET/POST/DELETE /cover-letters`.
- `POST /jobs/:id/apply` принимает `resumeId` и `coverLetterId`, проверяет владение документами.
- `GET /applications?type=&status=` — фильтры по типу и статусу, в ответе названия резюме и письма.
- `PATCH /applications/:id/status` — пользователь меняет статус внешнего отклика.
- `PATCH /employer/applications/:id/status` — работодатель меняет статус внутреннего.

**Проверено на Render**
```
RESUME создано, LETTER создано
APPLY: status=redirected, resume=True, letter=True
LIST: total=1, resumeTitle=Резюме для отклика, letterTitle=Деловое письмо
STATUS: viewed
```

## S15. Управляемые источники, premium и счётчик

**Модель**
- `sources`: `config`, `trusted`, `premium`, `schedule_minutes`.
- `jobs`: `premium`.

**API**
- `POST /admin/sources` — создать источник без деплоя.
- `PATCH /admin/sources/:id` — изменить параметры.
- `POST /admin/sources/:id/run` — прогон (dry-run или реальный).

**Telegram-коннектор**
- Канал из `config.channel` или URL `t.me/s/<канал>`.
- Парсит посты, дату, ссылку; сохраняет `raw_text`.
- Эвристики: заголовок, компания, город, зарплата, формат, навыки.

**Проверено на Render**
```
POST /admin/sources → {"id":"6f48825f-...","slug":"tg-test","status":"draft"}
POST /admin/sources/<id>/run {"dryRun":true}
→ {"stats":{"fetched":20,"created":0,"errors":0}}
```

**Счётчик откликов**
- `GET /jobs/:id` → `applicationsCount` (только наши отклики).
- В UI только в детальной: «N откликов через Стопки».
- Проверено: `applicationsCount = 1`.

## Тесты

116 API + 57 web, typecheck/lint/build зелёные.

## Ограничения

1. Правило `trusted → active`, остальные в модерацию, ещё не включено: все импортированные вакансии сейчас публикуются сразу.
2. Нет планировщика: прогоны только вручную.
3. RSS и JSON API коннекторы не реализованы.
4. LLM-извлечение не подключено к ingest — только эвристики.
5. Админ-панели нет, управление через API.
6. UI откликов («Перед откликом», фильтры, статусы) не сделан, хотя backend готов.
7. Premium-плашка только в детальной, в стопке нет.
8. Тестовый источник `tg-test` (канал @durov) остался черновиком в боевой базе.

## Следующее

S16: включить модерацию для нетрастед-источников, планировщик, RSS/JSON API.
S17: админ-бот — модерация, источники, статистика.
S19: UI откликов.
