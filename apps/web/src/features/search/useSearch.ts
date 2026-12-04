import { useInfiniteQuery } from '@tanstack/react-query';
import type { SearchResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useSearch(queryString: string) {
  return useInfiniteQuery({
    queryKey: ['search', queryString],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams(queryString);
      params.set('limit', '20');
      if (pageParam) {
        params.set('cursor', pageParam);
      }
      return apiRequest<SearchResponse>(`/search?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 30_000,
  });
}
