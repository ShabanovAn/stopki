# 02. Модель данных и ERD

Схема — PostgreSQL 16. Имена таблиц в `snake_case`, все первичные ключи — `uuid` (`gen_random_uuid()`), внешние ключи с явными `ON DELETE`. Время — `timestamptz`.

## 1. ERD: ядро MVP

```mermaid
erDiagram
  users ||--o{ user_roles : has
  users ||--|| profiles : has
  users ||--o{ auth_sessions : opens
  users ||--o{ resumes : owns
  resumes ||--o{ resume_versions : versions
  users ||--o{ favorites : saves
  users ||--o{ applications : sends
  users ||--o{ user_job_signals : produces
  companies ||--o{ company_members : includes
  companies ||--o{ jobs : posts
  jobs ||--o{ job_sources : sourced_from
  sources ||--o{ job_sources : provides
  sources ||--o{ source_runs : runs
  sources ||--o{ raw_records : stores
  jobs ||--o{ job_skills : requires
  skills ||--o{ job_skills : used_in
  jobs ||--o{ job_field_values : provenance
  jobs ||--o{ favorites : saved_in
  jobs ||--o{ applications : applied_to
  jobs ||--o{ job_events : history
  applications ||--o{ application_events : history
  moderation_items }o--|| jobs : reviews
```

## 2. Справочники и перечисления

| Enum | Значения |
| --- | --- |
| `user_role` | `job_seeker`, `employer`, `moderator`, `admin`, `sysadmin` |
| `user_status` | `active`, `blocked`, `deleted` |
| `job_status` | `draft`, `pending_moderation`, `active`, `stale`, `closed`, `removed`, `under_review` |
| `job_owner_type` | `platform`, `external` |
| `source_kind` | `api`, `rss`, `telegram`, `website`, `manual`, `partner` |
| `source_status` | `draft`, `active`, `paused`, `degraded`, `blocked`, `retired` |
| `work_mode` | `office`, `hybrid`, `remote` |
| `employment_type` | `full_time`, `part_time`, `contract`, `internship`, `freelance` |
| `experience_level` | `intern`, `junior`, `middle`, `senior`, `lead`, `executive` |
| `application_channel` | `internal`, `external_redirect`, `telegram` |
| `application_status` | `draft`, `redirected`, `sent`, `responded`, `closed`, `cancelled` |
| `signal_kind` | `view`, `save`, `skip`, `apply_click`, `hide_company`, `hide_source` |
| `moderation_status` | `pending`, `approved`, `rejected`, `escalated` |

Enum'ы хранятся как PG-enum только для стабильных наборов; всё, что может расширяться контентом (навыки, категории), — таблицы.

## 3. Таблицы

### identity

**users**
| Колонка | Тип | Ограничения |
| --- | --- | --- |
| id | uuid | PK |
| telegram_user_id | bigint | UNIQUE, NULL для не-Telegram входа (только dev) |
| username | text | NULL |
| first_name, last_name | text | NULL |
| language_code | text | default `ru` |
| status | user_status | default `active` |
| onboarding_completed_at | timestamptz | NULL |
| created_at, updated_at | timestamptz | NOT NULL |

Индексы: `UNIQUE (telegram_user_id) WHERE telegram_user_id IS NOT NULL`.

**user_roles** — `(user_id, role)`, PK составной. Один пользователь может быть и соискателем, и работодателем.

**auth_sessions**
| Колонка | Тип | Ограничения |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | FK → users |
| refresh_token_hash | text | UNIQUE, sha256 токена |
| expires_at | timestamptz | NOT NULL |
| revoked_at | timestamptz | NULL |
| rotated_from | uuid | NULL, цепочка ротации |
| user_agent_hash | text | NULL |
| ip_hash | text | NULL |
| created_at, last_used_at | timestamptz | NOT NULL |

Индекс: `(user_id, expires_at)`.

**telegram_auth_events** — защита от повтора: `id`, `telegram_user_id`, `auth_date`, `replay_key` UNIQUE (`sha256(initData)`), `received_at`, `ip_hash`. Запись хранится 24 часа, затем чистится джобой.

### profiles

**profiles**
| Колонка | Тип |
| --- | --- |
| id | uuid PK |
| user_id | uuid FK UNIQUE |
| headline | text NULL |
| about | text NULL |
| city | text NULL |
| country_code | char(2) NULL |
| work_modes | work_mode[] |
| salary_expectation_min | int NULL |
| salary_currency | char(3) NULL |
| experience_years | numeric(4,1) NULL |
| visibility | text default `employers` |
| created_at, updated_at | timestamptz |

**resumes** — `id`, `user_id`, `title`, `is_primary bool`, `status text`, timestamps.  
**resume_versions** — `id`, `resume_id`, `version_no int`, `source_file_id uuid NULL`, `content jsonb` (структура: experience[], education[], skills[], languages[]), `origin text` (`user` | `ai`), `ai_run_id uuid NULL`, `created_at`. Инвариант: `UNIQUE (resume_id, version_no)`, версии только добавляются, апдейт запрещён триггером.

**skills** — `id`, `canonical_name` UNIQUE, `aliases text[]`, `category text`.  
**profile_skills** — `(profile_id, skill_id)`, `level smallint NULL`, `years numeric(3,1) NULL`.  
**job_skills** — `(job_id, skill_id)`, `weight numeric(3,2)`, `origin text`.

### files

**files** — `id`, `owner_user_id`, `kind text` (`resume`, `avatar`, `company_logo`), `storage_key text UNIQUE`, `mime text`, `size_bytes int`, `sha256 text`, `status text` (`pending`, `ready`, `rejected`), `created_at`.

### companies

**companies** — `id`, `name`, `slug UNIQUE`, `description`, `website`, `logo_file_id`, `verification_status text`, `verified_at`, `created_by`, timestamps.  
**company_members** — `(company_id, user_id, role text)` (`owner` | `recruiter` | `viewer`), PK составной.

### jobs

**jobs** — каноническая (объединённая) вакансия.

| Колонка | Тип | Примечание |
| --- | --- | --- |
| id | uuid | PK |
| owner_type | job_owner_type | `platform` / `external` |
| company_id | uuid NULL | FK → companies; NULL для внешних без карточки компании |
| company_name_raw | text | как в источнике |
| title | text | как в источнике |
| title_normalized | text | для дедупа и поиска |
| description_raw | text | оригинал, не перезаписывается |
| description_normalized | text | очищенный HTML/текст |
| salary_min, salary_max | int NULL | в минорных единицах валюты |
| salary_currency | char(3) NULL | ISO 4217 |
| salary_period | text NULL | `month`, `year`, `hour`, `project` |
| is_salary_negotiable | bool | default false |
| location_city, location_region | text NULL | |
| country_code | char(2) NULL | |
| work_mode | work_mode NULL | |
| employment_type | employment_type NULL | |
| experience_level | experience_level NULL | |
| published_at | timestamptz NULL | из источника |
| expires_at | timestamptz NULL | |
| first_seen_at, last_seen_at | timestamptz | NOT NULL |
| last_checked_at | timestamptz NULL | |
| status | job_status | default `draft` |
| status_reason | text NULL | почему stale/closed |
| quality_score | numeric(4,3) | 0..1 |
| content_hash | text | hash ключевых полей |
| simhash | bigint | для нечёткого дедупа |
| search_vector | tsvector | generated |
| data_origin | text | `live` / `demo` |
| created_at, updated_at | timestamptz | |

Индексы: `(status, published_at DESC)`, `(status, first_seen_at DESC)`, GIN на `search_vector`, GIN `title_normalized gin_trgm_ops`, `(company_id)`, `(content_hash)`.

**job_sources** — связь с публикацией источника (одна вакансия ↔ много источников).
| Колонка | Тип |
| --- | --- |
| id | uuid PK |
| job_id | uuid FK |
| source_id | uuid FK |
| external_id | text |
| url, url_normalized | text |
| raw_record_id | uuid NULL |
| trust_score | numeric(3,2) |
| is_primary | bool |
| published_at, last_seen_at | timestamptz |

Ограничения: `UNIQUE (source_id, external_id)`, `UNIQUE (source_id, url_normalized)`.

**job_field_values** — происхождение значений при конфликте полей (§8.2): `id`, `job_id`, `field text`, `value jsonb`, `source_id`, `observed_at`, `confidence numeric`.

**job_events** — `id`, `job_id`, `type text` (`created`, `status_changed`, `merged`, `edited`, `moderated`), `payload jsonb`, `actor_user_id`, `created_at`.

### favorites / applications

**favorites** — `(user_id, job_id)` PK составной, `note text NULL`, `created_at`, `updated_at`.  
**applications**
| Колонка | Тип |
| --- | --- |
| id | uuid PK |
| user_id, job_id | uuid FK |
| channel | application_channel |
| status | application_status |
| resume_version_id | uuid NULL |
| cover_letter | text NULL |
| redirect_url | text NULL |
| confirmed_at | timestamptz NULL |
| confirmation_source | text NULL | (`platform` / `user_manual`) |
| created_at, updated_at | timestamptz |

Ограничение: `UNIQUE (user_id, job_id, channel)` — повторный отклик обновляет существующий, а не дублирует.

Инвариант: `status = 'sent'` возможен только при `confirmed_at IS NOT NULL`; проверка в сервисе и CHECK-констрейнт.

**application_events** — `id`, `application_id`, `from_status`, `to_status`, `actor_user_id`, `note`, `created_at`.

### signals / ranking

**user_job_signals** — `id`, `user_id`, `job_id`, `kind signal_kind`, `weight numeric`, `created_at`. Индексы: `(user_id, created_at DESC)`, `(job_id)`. Для MVP — append-only, агрегаты считаются на лету с лимитом окна 90 дней.

### sources / ingestion

**sources**
| Колонка | Тип |
| --- | --- |
| id | uuid PK |
| slug | text UNIQUE |
| name | text |
| kind | source_kind |
| url | text NULL |
| status | source_status default `draft` |
| access_basis | text | правовое основание |
| access_notes | text NULL |
| polling_policy | jsonb | `{intervalMinutes, window, maxPages, requestsPerHour, timezone, priority}` |
| trust_score | numeric(3,2) default 0.5 |
| quality_score | numeric(3,2) NULL |
| owner | text NULL |
| notes | text NULL |
| last_success_at, last_error_at | timestamptz NULL |
| consecutive_failures | int default 0 |
| created_at, updated_at | timestamptz |

**source_runs** — `id`, `source_id`, `started_at`, `finished_at`, `status` (`ok`/`partial`/`failed`), `stats jsonb` (`{fetched, created, updated, skipped, errors}`), `error text`, `cursor_before`, `cursor_after`.  
**ingestion_cursors** — `source_id` PK, `cursor jsonb`, `updated_at`.  
**raw_records** — `id`, `source_id`, `external_id`, `payload jsonb`, `http_status int`, `content_hash`, `fetched_at`, `run_id`. Retention: 30 дней, затем удаление (сырьё не нужно для работы, но нужно для разбора ошибок).

### dedup

**job_merge_candidates** — `id`, `left_job_id`, `right_job_id`, `score numeric`, `reasons jsonb`, `status text` (`pending`/`merged`/`rejected`), `decided_by`, `created_at`, `decided_at`. Ограничение: `UNIQUE (left_job_id, right_job_id)` с упорядочиванием пары по uuid.

### moderation

**moderation_items** — `id`, `subject_type text` (`job`/`company`/`report`), `subject_id uuid`, `reason text`, `status moderation_status`, `assigned_to uuid NULL`, `decision text NULL`, `decided_at`, `sla_due_at`, `created_at`.  
**reports** — `id`, `reporter_user_id`, `subject_type`, `subject_id`, `reason`, `comment`, `status`, `created_at`.

### ai / audit / analytics

**ai_runs** — `id`, `user_id`, `tool text`, `provider text`, `model text`, `prompt_tokens int`, `completion_tokens int`, `cost_usd numeric(10,6)`, `status text`, `latency_ms int`, `error text`, `input_ref jsonb`, `output_ref jsonb`, `created_at`. Индекс `(user_id, created_at DESC)`.  
**audit_log** — `id`, `actor_user_id`, `actor_role`, `action text`, `entity_type`, `entity_id`, `before jsonb`, `after jsonb`, `ip_hash`, `request_id`, `created_at`. Append-only (нет update/delete прав у приложения).  
**analytics_events** — `id`, `user_id NULL`, `name text`, `props jsonb`, `occurred_at`, `received_at`, `request_id`.  
**feature_flags** — `key` PK, `value jsonb`, `updated_by`, `updated_at`.

### entitlements (задел под PRO)

**plans** — `id`, `code` (`free`/`pro`), `name`, `limits jsonb` (`{aiRequestsPerMonth, savedSearches, favorites, resumeVersions}`).  
**user_entitlements** — `user_id` PK, `plan_code`, `source text` (`default`/`grant`/`payment`), `valid_until timestamptz NULL`, `updated_at`.

MVP: у всех `free`, проверка лимитов — через `EntitlementsService`, значения в `plans.limits`.

## 4. Инварианты (проверяются тестами)

1. `jobs.description_raw` никогда не изменяется после вставки; нормализация пишет только в `description_normalized`.
2. `job_sources` не может ссылаться на `raw_records` другого источника.
3. `applications.status = 'sent'` ⟹ `confirmed_at NOT NULL` и `channel != 'external_redirect'`.
4. `external_redirect` не может получить статус `sent` автоматически — только `redirected` и затем `user_manual`-подтверждение.
5. `visible` вакансия обязана иметь ≥ 1 `job_sources` с `source.status = active` (или `owner_type = platform`).
6. `stale`/`closed` не попадают в ленту и поиск по умолчанию, но доступны по прямой ссылке с пометкой.
7. Один пользователь — один профиль, но много резюме и версий; версии неизменяемы.
8. Все персональные данные удаляются каскадно при `users.status = deleted` (кроме audit log с хешированным актором).

## 5. Переходы статусов вакансии

```
draft ──publish──> pending_moderation ──approve──> active
                                        └─reject──> removed
active ──no_confirmation_for_N_days──> stale ──confirmed──> active
active ──explicit_close──> closed
active ──moderation_block──> under_review ──> removed | active
stale ──retention_expired──> closed
```

Правило `N` задаётся политикой источника (`freshness_policy.jsonb` в `sources` или константы по `kind`). Для `platform` — `expires_at` обязателен, иначе 30 дней по умолчанию.

## 6. Миграции и сиды

- Prisma Migrate, история в `apps/api/prisma/migrations`.
- `prisma/seed.ts`: справочники (навыки, планы), 100 источников из `data/sources.seed.json`.
- Демо-данные — отдельный скрипт `pnpm seed:demo`, помечает `data_origin = 'demo'`.

## 7. Запросы, которые определяют индексы

**Лента (стопка):** активные вакансии, отфильтрованные предпочтениями, без уже просмотренных/сохранённых пользователем, курсор `(rank_score, id)`.
**Поиск:** `search_vector @@ plainto_tsquery('russian', $1)` + фильтры + сортировка по релевантности/дате.
**Мои отклики:** `applications` по `user_id` с join на `jobs`, сортировка `updated_at DESC`.

Все три — keyset-пагинация; offset-запросы запрещены в коде (ревью-правило).
