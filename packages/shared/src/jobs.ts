import { z } from 'zod';
import { jobCardSchema } from './feed';

export const applicationStatuses = [
  'draft',
  'redirected',
  'sent',
  'responded',
  'closed',
  'cancelled',
] as const;

export const applicationChannels = ['internal', 'external_redirect', 'telegram'] as const;

export const applicationStateSchema = z.object({
  id: z.uuid(),
  channel: z.enum(applicationChannels),
  status: z.enum(applicationStatuses),
  createdAt: z.string(),
  confirmedAt: z.string().nullable(),
  confirmationSource: z.string().nullable(),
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
});

export type JobDetail = z.infer<typeof jobDetailSchema>;

export const applyInputSchema = z.object({
  coverLetter: z.string().trim().max(4000, 'Письмо не длиннее 4000 символов').optional(),
});

export type ApplyInput = z.infer<typeof applyInputSchema>;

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
});

export type ApplicationItem = z.infer<typeof applicationItemSchema>;

export const applicationsResponseSchema = z.object({
  items: z.array(applicationItemSchema),
  total: z.number().int(),
});

export type ApplicationsResponse = z.infer<typeof applicationsResponseSchema>;
