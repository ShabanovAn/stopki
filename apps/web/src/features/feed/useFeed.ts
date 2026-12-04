import { useInfiniteQuery } from '@tanstack/react-query';
import type { FeedResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useFeed(limit = 10) {
  return useInfiniteQuery({
    queryKey: ['feed', limit],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (pageParam) {
        params.set('cursor', pageParam);
      }
      return apiRequest<FeedResponse>(`/feed?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 30_000,
  });
}
