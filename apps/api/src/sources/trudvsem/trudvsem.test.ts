import { describe, expect, it, vi } from 'vitest';
import { TRUDVSEM_FIXTURES } from './trudvsem.fixtures';
import { TrudvsemConnector } from './trudvsem.connector';
import {
  buildTrudvsemRawText,
  normalizeCurrency,
  normalizeEmployment,
  normalizeExperience,
  normalizeTrudvsemVacancy,
  normalizeWorkMode,
  parseTrudvsemDate,
} from './trudvsem.normalize';

describe('Trudvsem normalizer', () => {
  it('разбирает реальную вакансию: зарплата, занятость, опыт, регион', () => {
    const normalized = normalizeTrudvsemVacancy(TRUDVSEM_FIXTURES[0]!, 'https://trudvsem.ru');

    expect(normalized.title).toBe('Электрослесарь / Слесарь- электрик');
    expect(normalized.companyName).toBe('ООО "ИЗВЛ"');
    expect(normalized.salaryMin).toBe(65000);
    expect(normalized.salaryMax).toBe(70000);
    expect(normalized.salaryCurrency).toBe('RUB');
    expect(normalized.locationCity).toBe('Тульская область');
    expect(normalized.employmentType).toBe('full_time');
    expect(normalized.workMode).toBe('office');
    expect(normalized.experienceLevel).toBe('junior');
    expect(normalized.url).toContain('trudvsem.ru/vacancy/card/');
    expect(normalized.contentHash).toHaveLength(64);
  });

  it('распознаёт удалёнку и убирает дубли навыков', () => {
    const normalized = normalizeTrudvsemVacancy(TRUDVSEM_FIXTURES[1]!, 'https://trudvsem.ru');

    expect(normalized.workMode).toBe('remote');
    expect(normalized.skills).toEqual(['React', 'TypeScript', 'CSS']);
    expect(normalized.experienceLevel).toBe('middle');
  });

  it('нормализует валюту и подписи Трудвсема', () => {
    expect(normalizeCurrency('«руб.»')).toBe('RUB');
    expect(normalizeCurrency('RUB')).toBe('RUB');
    expect(normalizeCurrency('долл.')).toBe('USD');
    expect(normalizeCurrency('')).toBeNull();
    expect(normalizeCurrency('неизвестно')).toBeNull();
  });

  it('переводит график и занятость в наши enum', () => {
    expect(normalizeWorkMode('Удалённая работа')).toBe('remote');
    expect(normalizeWorkMode('Гибкий график')).toBe('hybrid');
    expect(normalizeWorkMode('Сменная работа')).toBe('office');
    expect(normalizeWorkMode(null)).toBeNull();

    expect(normalizeEmployment('Полная занятость')).toBe('full_time');
    expect(normalizeEmployment('Частичная занятость')).toBe('part_time');
    expect(normalizeEmployment('Проектная работа')).toBe('contract');
    expect(normalizeEmployment('Стажировка')).toBe('internship');
  });

  it('переводит годы опыта в уровни', () => {
    expect(normalizeExperience(0)).toBe('intern');
    expect(normalizeExperience(1)).toBe('junior');
    expect(normalizeExperience(3)).toBe('middle');
    expect(normalizeExperience(5)).toBe('senior');
    expect(normalizeExperience(8)).toBe('lead');
    expect(normalizeExperience(null)).toBeNull();
  });

  it('разбирает дату со смещением без двоеточия', () => {
    const date = parseTrudvsemDate('2026-12-04T13:39:59+0300');
    expect(date?.toISOString()).toBe('2026-12-04T10:39:59.000Z');
    expect(parseTrudvsemDate('не дата')).toBeNull();
  });

  it('сохраняет сырой текст для перепроверки', () => {
    const raw = buildTrudvsemRawText(TRUDVSEM_FIXTURES[1]!);
    expect(raw).toContain('Frontend-разработчик');
    expect(raw).toContain('ООО «Технологии»');
    expect(raw).toContain('React');
  });
});

describe('TrudvsemConnector', () => {
  it('ходит в открытые данные и отдаёт курсор следующей страницы', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: '200',
          meta: { total: 5 },
          results: { vacancies: TRUDVSEM_FIXTURES.map((vacancy) => ({ vacancy })) },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const connector = new TrudvsemConnector();
    const page = await connector.fetchPage({ cursor: null, perPage: 2 });

    expect(page.records).toHaveLength(2);
    expect(page.nextCursor).toBe('2');
    expect(page.hasMore).toBe(true);
    expect(page.httpStatus).toBe(200);
    expect(page.records[0]?.rawText).toContain('Электрослесарь');

    const requested = String(fetchMock.mock.calls[0]?.[0]);
    expect(requested).toContain('offset=0');
    expect(requested).toContain('limit=2');

    vi.unstubAllGlobals();
  });

  it('падает с понятной ошибкой на HTTP 500', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('error', { status: 500 })));
    const connector = new TrudvsemConnector();

    await expect(connector.fetchPage({ cursor: null, perPage: 10 })).rejects.toThrow(
      /trudvsem\.ru ответил HTTP 500/,
    );

    vi.unstubAllGlobals();
  });
});
