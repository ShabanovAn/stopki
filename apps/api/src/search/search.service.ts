import { Inject, Injectable } from '@nestjs/common';
import type { SearchQuery, SearchResponse } from '@stopki/shared';
import { SEARCH_PORT, type SearchPort } from './search.port';

@Injectable()
export class SearchService {
  constructor(@Inject(SEARCH_PORT) private readonly port: SearchPort) {}

  search(userId: string, query: SearchQuery): Promise<SearchResponse> {
    return this.port.search(userId, query);
  }
}
