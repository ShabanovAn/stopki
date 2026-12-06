import { z } from 'zod';

export const aiTools = ['resume_parse', 'resume_adapt', 'cover_letter'] as const;

export const aiUsageSchema = z.object({
  used: z.number().int(),
  limit: z.number().int(),
  plan: z.string(),
});

export type AiUsage = z.infer<typeof aiUsageSchema>;

export const parsedResumeSchema = z.object({
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(
    z.object({ company: z.string(), role: z.string(), period: z.string() }),
  ),
  education: z.array(z.string()),
});

export type ParsedResume = z.infer<typeof parsedResumeSchema>;

export const aiDraftSchema = z.object({
  runId: z.uuid(),
  tool: z.enum(aiTools),
  text: z.string(),
  provider: z.string(),
  model: z.string(),
  parsed: parsedResumeSchema.nullable(),
});

export type AiDraft = z.infer<typeof aiDraftSchema>;

export const resumeVersionSchema = z.object({
  id: z.uuid(),
  versionNo: z.number().int(),
  text: z.string(),
  origin: z.enum(['user', 'ai', 'file']),
  createdAt: z.string(),
});

export const resumeSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  isPrimary: z.boolean(),
  latest: resumeVersionSchema.nullable(),
  versionsCount: z.number().int(),
});

export type Resume = z.infer<typeof resumeSchema>;

export const resumesResponseSchema = z.object({ items: z.array(resumeSchema) });
export type ResumesResponse = z.infer<typeof resumesResponseSchema>;

export const resumeDetailSchema = z.object({
  resume: resumeSchema,
  versions: z.array(resumeVersionSchema),
});

export type ResumeDetail = z.infer<typeof resumeDetailSchema>;
