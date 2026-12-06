import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApplyResult, CoverLettersResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useCoverLetters() {
  return useQuery({
    queryKey: ['cover-letters'],
    queryFn: () => apiRequest<CoverLettersResponse>('/cover-letters'),
    staleTime: 30_000,
  });
}

export interface ApplyDocuments {
  resumeId?: string;
  resumeText?: string;
  coverLetterId?: string;
  coverLetter?: string;
}

export function useApplyWithDocuments(jobId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ApplyDocuments) =>
      apiRequest<ApplyResult>(`/jobs/${jobId}/apply`, { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      void queryClient.invalidateQueries({ queryKey: ['applications'] });
    },
  });
}
