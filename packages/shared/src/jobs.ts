import { z } from 'zod';
import { jobCardSchema } from './feed';

export const applicationStatuses = [
  'draft',
  'redirected',
  'sent',
  'responded',
  'viewed',
  'invited',
  'rejected',
  'hired',
  'closed',
  'cancelled',
] as const;

export const userExternalStatuses = ['viewed', 'invited', 'rejected', 'cancelled'] as const;
export const employerStatuses = ['viewed', 'invited', 'rejected', 'hired'] as const;

export const applicationChannels = ['internal', 'external_redirect', 'telegram'] as const;

export const applicationStateSchema = z.object({
  id: z.uuid(),
  channel: z.enum(applicationChannels),
  status: z.enum(applicationStatuses),
  resumeId: z.uuid().nullable(),
  coverLetterId: z.uuid().nullable(),
  createdAt: z.string(),
  confirmedAt: z.string().nullable(),
  confirmationSource: z.string().nullable(),
  employerViewedAt: z.string().nullable(),
});

export type ApplicationState = z.infer<typeof applicationStateSchema>;

export const jobDetailSchema = jobCardSchema.extend({
  ownerType: z.enum(['platform', 'external']),
  status: z.enum([
    'draft',
    'pending_moderation',
    'active',
    'stale',
    'closed',
    'removed',
    'under_review',
  ]),
  sourceUrl: z.string().nullable(),
  sourcePublishedAt: z.string().nullable(),
  lastCheckedAt: z.string().nullable(),
  firstSeenAt: z.string(),
  isFavorite: z.boolean(),
  favoriteNote: z.string().nullable(),
  application: applicationStateSchema.nullable(),
  premium: z.boolean().default(false),
  applicationsCount: z.number().int(),
  contactTelegram: z.string().nullable(),
  contactEmail: z.string().nullable(),
});

export type JobDetail = z.infer<typeof jobDetailSchema>;

export const applyInputSchema = z.object({
  coverLetter: z.string().trim().max(4000, 'Письмо не длиннее 4000 символов').optional(),
  resumeId: z.uuid().optional(),
  resumeText: z.string().trim().max(8000, 'Резюме не длиннее 8000 символов').optional(),
  coverLetterId: z.uuid().optional(),
});

export type ApplyInput = z.infer<typeof applyInputSchema>;

export const coverLetterSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  text: z.string(),
  updatedAt: z.string(),
});

export type CoverLetter = z.infer<typeof coverLetterSchema>;

export const coverLettersResponseSchema = z.object({ items: z.array(coverLetterSchema) });
export type CoverLettersResponse = z.infer<typeof coverLettersResponseSchema>;

export const coverLetterInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  text: z.string().trim().min(20).max(4000),
});

export const applyResultSchema = z.object({
  application: applicationStateSchema,
  /** Куда вести пользователя: ссылка на первоисточник для внешних вакансий. */
  redirectUrl: z.string().nullable(),
});

export type ApplyResult = z.infer<typeof applyResultSchema>;

export const applicationItemSchema = applicationStateSchema.extend({
  jobId: z.uuid(),
  jobTitle: z.string(),
  company: z.string(),
  coverLetter: z.string().nullable(),
  resumeTitle: z.string().nullable(),
  coverLetterTitle: z.string().nullable(),
  sourceUrl: z.string().nullable(),
});

export type ApplicationItem = z.infer<typeof applicationItemSchema>;

export const applicationsResponseSchema = z.object({
  items: z.array(applicationItemSchema),
  total: z.number().int(),
});

export type ApplicationsResponse = z.infer<typeof applicationsResponseSchema>;
