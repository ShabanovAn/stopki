import { describe, expect, it, vi } from 'vitest';
import type { SearchResponse } from '@stopki/shared';
import { SearchService } from './search.service';
import type { SearchPort } from './search.port';

describe('SearchService', () => {
  it('делегирует поиск порту и возвращает его результат', async () => {
    const response: SearchResponse = { items: [], total: 0, nextCursor: null };
    const port: SearchPort = { search: vi.fn().mockResolvedValue(response) };
    const service = new SearchService(port);

    const query = { sort: 'relevance' as const, limit: 20 };
    await expect(service.search('user-1', query)).resolves.toBe(response);
    expect(port.search).toHaveBeenCalledWith('user-1', query);
  });
});
