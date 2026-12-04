import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApplyResult, JobDetail } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useJob(id: string) {
  return useQuery({
    queryKey: ['job', id],
    queryFn: () => apiRequest<JobDetail>(`/jobs/${id}`),
    staleTime: 30_000,
    retry: (failureCount, error) => {
      if (error instanceof Error && 'status' in error && (error as { status?: number }).status === 404) {
        return false;
      }
      return failureCount < 1;
    },
  });
}

export function useJobActions(id: string) {
  const queryClient = useQueryClient();

  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['job', id] });
    void queryClient.invalidateQueries({ queryKey: ['favorites'] });
    void queryClient.invalidateQueries({ queryKey: ['applications'] });
    void queryClient.invalidateQueries({ queryKey: ['feed'] });
  };

  return {
    refresh,
    recordView: async (): Promise<void> => {
      await apiRequest(`/jobs/${id}/view`, { method: 'POST' }).catch(() => undefined);
    },
    apply: (coverLetter?: string): Promise<ApplyResult> =>
      apiRequest<ApplyResult>(`/jobs/${id}/apply`, {
        method: 'POST',
        body: coverLetter ? { coverLetter } : {},
      }),
    confirmManual: (applicationId: string): Promise<unknown> =>
      apiRequest(`/applications/${applicationId}/confirm-manual`, { method: 'POST' }),
    addFavorite: (): Promise<unknown> => apiRequest(`/favorites/${id}`, { method: 'POST' }),
    removeFavorite: (): Promise<unknown> => apiRequest(`/favorites/${id}`, { method: 'DELETE' }),
  };
}
