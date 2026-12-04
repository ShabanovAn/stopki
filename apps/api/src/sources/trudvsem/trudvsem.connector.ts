import { Injectable } from '@nestjs/common';
import type {
  Connector,
  FetchPageParams,
  FetchPageResult,
  NormalizedVacancy,
  RawVacancyRecord,
} from '../connector.types';
import {
  buildTrudvsemRawText,
  normalizeTrudvsemVacancy,
  type TrudvsemVacancy,
} from './trudvsem.normalize';

interface TrudvsemResponse {
  status?: string;
  meta?: { total?: number };
  results?: { vacancies?: Array<{ vacancy: TrudvsemVacancy }> };
}

/** Открытые данные портала «Работа России» (trudvsem.ru). */
@Injectable()
export class TrudvsemConnector implements Connector {
  readonly slug = 'trudvsem';
  readonly hosts = ['opendata.trudvsem.ru', 'trudvsem.ru'];

  async fetchPage({ cursor, perPage }: FetchPageParams): Promise<FetchPageResult> {
    const offset = cursor ? Number.parseInt(cursor, 10) : 0;
    const url = new URL('https://opendata.trudvsem.ru/api/v1/vacancies');
    url.searchParams.set('offset', String(Number.isFinite(offset) ? offset : 0));
    url.searchParams.set('limit', String(perPage));

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Stopki/0.1 (job aggregator; contact: owner@stopki.example)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      throw new Error(`trudvsem.ru ответил HTTP ${response.status} на запрос вакансий`);
    }

    const data = (await response.json()) as TrudvsemResponse;
    if (data.status && data.status !== '200') {
      throw new Error(`trudvsem.ru вернул статус ${data.status}`);
    }

    const items = data.results?.vacancies ?? [];
    const total = data.meta?.total ?? 0;
    const nextOffset = (Number.isFinite(offset) ? offset : 0) + items.length;

    return {
      records: items.map((item) => this.toRecord(item.vacancy)),
      nextCursor: nextOffset < total ? String(nextOffset) : null,
      hasMore: nextOffset < total,
      httpStatus: response.status,
    };
  }

  normalize(record: RawVacancyRecord): NormalizedVacancy {
    return normalizeTrudvsemVacancy(record.payload as TrudvsemVacancy, record.url);
  }

  private toRecord(vacancy: TrudvsemVacancy): RawVacancyRecord {
    return {
      externalId: vacancy.id,
      url: vacancy.vac_url ?? `https://trudvsem.ru/vacancy/card/${vacancy.id}`,
      publishedAt: null,
      payload: vacancy,
      rawText: buildTrudvsemRawText(vacancy),
    };
  }
}
