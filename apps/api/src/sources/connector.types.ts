import type { EmploymentType, ExperienceLevel, WorkMode } from '@prisma/client';

export interface RawVacancyRecord {
  externalId: string;
  url: string;
  publishedAt: Date | null;
  payload: unknown;
  /** Сырой текст источника: сохраняется для перепроверки и будущего LLM-извлечения. */
  rawText?: string;
}

export interface NormalizedVacancy {
  externalId: string;
  url: string;
  title: string;
  titleNormalized: string;
  companyName: string;
  description: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  locationCity: string | null;
  countryCode: string | null;
  workMode: WorkMode | null;
  employmentType: EmploymentType | null;
  experienceLevel: ExperienceLevel | null;
  skills: string[];
  publishedAt: Date | null;
  contentHash: string;
  /** Значение категории источника для маппинга (например, «Сфера деятельности» Trudvsem). */
  sourceCategory?: string | null;
}

export interface FetchPageParams {
  cursor: string | null;
  perPage: number;
}

export interface FetchPageResult {
  records: RawVacancyRecord[];
  nextCursor: string | null;
  hasMore: boolean;
  httpStatus?: number;
}

export interface ConnectorSource {
  url: string | null;
  config: unknown;
}

export interface Connector {
  readonly slug: string;
  /** Хосты, которые обслуживает коннектор: позволяет завести второй источник на тот же API. */
  readonly hosts: string[];
  fetchPage(params: FetchPageParams, source?: ConnectorSource): Promise<FetchPageResult>;
  normalize(record: RawVacancyRecord): NormalizedVacancy;
}
