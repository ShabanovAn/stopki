import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AiDraft, AiUsage, ResumeDetail, ResumesResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

interface ResumeVersion {
  id: string;
  versionNo: number;
  text: string;
  origin: 'user' | 'ai';
  createdAt: string;
}

export function useAiUsage() {
  return useQuery({
    queryKey: ['ai', 'usage'],
    queryFn: () => apiRequest<AiUsage>('/ai/usage'),
    staleTime: 30_000,
  });
}

export function useResumes() {
  return useQuery({
    queryKey: ['resumes'],
    queryFn: () => apiRequest<ResumesResponse>('/resumes'),
    staleTime: 30_000,
  });
}

export function useResumeDetail(id: string | null) {
  return useQuery({
    queryKey: ['resumes', id],
    enabled: id !== null,
    queryFn: () => apiRequest<ResumeDetail>(`/resumes/${id}`),
    staleTime: 15_000,
  });
}

export function useCreateResume() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { title: string; text: string }) =>
      apiRequest<ResumeDetail>('/resumes', { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resumes'] });
    },
  });
}

export function useAddVersion(resumeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { text: string; origin: 'user' | 'ai'; aiRunId?: string }) =>
      apiRequest<ResumeVersion>(`/resumes/${resumeId}/versions`, { method: 'POST', body: input }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resumes'] });
    },
  });
}

export function useUploadResumeFile(resumeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return apiRequest<{ file: { fileName: string }; version: ResumeVersion }>(
        `/resumes/${resumeId}/files`,
        { method: 'POST', body: form },
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['resumes'] });
    },
  });
}

export function useAiTool() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input:
      | { tool: 'parse'; text: string }
      | { tool: 'adapt'; text: string; jobId: string }
      | { tool: 'cover'; jobId: string; tone?: string }) => {
      if (input.tool === 'parse') {
        return apiRequest<AiDraft>('/ai/resume/parse', { method: 'POST', body: { text: input.text } });
      }
      if (input.tool === 'adapt') {
        return apiRequest<AiDraft>('/ai/resume/adapt', {
          method: 'POST',
          body: { text: input.text, jobId: input.jobId },
        });
      }
      return apiRequest<AiDraft>('/ai/cover-letter', {
        method: 'POST',
        body: { jobId: input.jobId, tone: input.tone },
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });
}
