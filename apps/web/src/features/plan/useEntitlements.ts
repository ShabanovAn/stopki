import { useQuery } from '@tanstack/react-query';
import type { Entitlements } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useEntitlements() {
  return useQuery({
    queryKey: ['entitlements'],
    queryFn: () => apiRequest<Entitlements>('/me/entitlements'),
    staleTime: 30_000,
  });
}
