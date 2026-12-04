import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OnboardingInput, OnboardingState } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useOnboardingState() {
  return useQuery({
    queryKey: ['onboarding'],
    queryFn: () => apiRequest<OnboardingState>('/me/onboarding'),
  });
}

export function useSaveOnboarding() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: OnboardingInput) =>
      apiRequest<OnboardingState>('/me/onboarding', { method: 'PUT', body: input }),
    onSuccess: (state) => {
      queryClient.setQueryData(['onboarding'], state);
    },
  });
}
