import { useQuery } from '@tanstack/react-query';
import type { TaxonomyResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useTaxonomy(kind: 'professions' | 'industries', enabled = true) {
  return useQuery({
    queryKey: ['taxonomy', kind],
    queryFn: () => apiRequest<TaxonomyResponse>(`/${kind}`),
    staleTime: 5 * 60_000,
    enabled,
  });
}
