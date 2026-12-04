import { useQuery } from '@tanstack/react-query';
import type { FeedResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useFeed(limit = 20) {
  return useQuery({
    queryKey: ['feed', limit],
    queryFn: () => apiRequest<FeedResponse>(`/feed?limit=${limit}`),
    staleTime: 60_000,
  });
}
