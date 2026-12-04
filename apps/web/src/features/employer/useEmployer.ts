import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateCompanyInput,
  EmployerApplications,
  EmployerJob,
  EmployerJobDetail,
  EmployerJobs,
  EmployerState,
  VacancyInput,
} from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useEmployerState() {
  return useQuery({
    queryKey: ['employer', 'state'],
    queryFn: () => apiRequest<EmployerState>('/employer/state'),
    staleTime: 30_000,
  });
}

export function useCreateCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCompanyInput) =>
      apiRequest<EmployerState>('/employer/companies', { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer'] });
    },
  });
}

export function useEmployerJobs() {
  return useQuery({
    queryKey: ['employer', 'jobs'],
    queryFn: () => apiRequest<EmployerJobs>('/employer/jobs'),
    staleTime: 15_000,
  });
}

export function useCreateVacancy() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: VacancyInput) =>
      apiRequest<EmployerJob>('/employer/jobs', { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer', 'jobs'] });
    },
  });
}

export function useEmployerJob(id: string) {
  return useQuery({
    queryKey: ['employer', 'job', id],
    queryFn: () => apiRequest<EmployerJobDetail>(`/employer/jobs/${id}`),
    staleTime: 15_000,
  });
}

export function useEmployerApplications(id: string) {
  return useQuery({
    queryKey: ['employer', 'applications', id],
    queryFn: () => apiRequest<EmployerApplications>(`/employer/jobs/${id}/applications`),
    staleTime: 15_000,
  });
}

export function useCloseJob(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest(`/employer/jobs/${id}/close`, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['employer'] });
    },
  });
}
