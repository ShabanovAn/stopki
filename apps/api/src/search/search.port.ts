import type { SearchQuery, SearchResponse } from '@stopki/shared';

export const SEARCH_PORT = Symbol('SEARCH_PORT');

/**
 * Порт поиска. MVP использует PostgreSQL FTS; OpenSearch подключается
 * реализацией этого интерфейса без изменений в контроллере и клиентах.
 */
export interface SearchPort {
  search(userId: string, query: SearchQuery): Promise<SearchResponse>;
}
