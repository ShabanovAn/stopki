import { Inject, Injectable } from '@nestjs/common';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';
import type {
  Connector,
  FetchPageParams,
  FetchPageResult,
  NormalizedVacancy,
  RawVacancyRecord,
} from '../connector.types';
import { HH_FIXTURES } from './hh.fixtures';
import { normalizeHhVacancy, type HhVacancy } from './hh.normalize';

interface HhResponse {
  items?: HhVacancy[];
  page?: number;
  pages?: number;
}

@Injectable()
export class HhConnector implements Connector {
  readonly slug = 'hh-ru';
  readonly hosts = ['api.hh.ru'];

  constructor(@Inject(ENV) private readonly env: Env) {}

  async fetchPage({ cursor, perPage }: FetchPageParams): Promise<FetchPageResult> {
    if (this.env.useHhFixtures) {
      const records = HH_FIXTURES.map((vacancy) => this.toRecord(vacancy));
      return { records, nextCursor: null, hasMore: false, httpStatus: 200 };
    }

    const url = new URL('https://api.hh.ru/vacancies');
    url.searchParams.set('per_page', String(perPage));
    url.searchParams.set('page', cursor ?? '0');
    url.searchParams.set('order_by', 'publication_time');

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Stopki/0.1 (job aggregator; contact: owner@stopki.example)',
        'HH-User-Agent': 'Stopki/0.1',
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      throw new Error(`hh.ru ответил HTTP ${response.status} на запрос вакансий`);
    }

    const data = (await response.json()) as HhResponse;
    const page = data.page ?? 0;
    const pages = data.pages ?? 1;
    const items = data.items ?? [];

    return {
      records: items.map((vacancy) => this.toRecord(vacancy)),
      nextCursor: page + 1 < pages ? String(page + 1) : null,
      hasMore: page + 1 < pages,
      httpStatus: response.status,
    };
  }

  normalize(record: RawVacancyRecord): NormalizedVacancy {
    return normalizeHhVacancy(record.payload as HhVacancy, record.url);
  }

  private toRecord(vacancy: HhVacancy): RawVacancyRecord {
    return {
      externalId: vacancy.id,
      url: vacancy.alternate_url ?? `https://hh.ru/vacancy/${vacancy.id}`,
      publishedAt: vacancy.published_at ? new Date(vacancy.published_at) : null,
      payload: vacancy,
    };
  }
}
