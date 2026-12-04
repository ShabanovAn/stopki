import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import type { FavoritesResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useFavorites(limit = 20) {
  return useInfiniteQuery({
    queryKey: ['favorites', limit],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (pageParam) {
        params.set('cursor', pageParam);
      }
      return apiRequest<FavoritesResponse>(`/favorites?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    staleTime: 15_000,
  });
}

export function useFavoriteActions() {
  const queryClient = useQueryClient();

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['favorites'] });
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
  };

  return {
    remove: async (jobId: string): Promise<void> => {
      await apiRequest(`/favorites/${jobId}`, { method: 'DELETE' });
      invalidate();
    },
    add: async (jobId: string): Promise<void> => {
      await apiRequest(`/favorites/${jobId}`, { method: 'POST' });
      invalidate();
    },
    updateNote: async (jobId: string, note: string | null): Promise<void> => {
      await apiRequest(`/favorites/${jobId}`, { method: 'PATCH', body: { note } });
      invalidate();
    },
  };
}
