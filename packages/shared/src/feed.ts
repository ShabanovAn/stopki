import { z } from 'zod';
import { employmentTypes, experienceLevels, workModes } from './domain';

export const jobCardSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  company: z.string(),
  description: z.string(),
  salaryMin: z.number().int().nullable(),
  salaryMax: z.number().int().nullable(),
  salaryCurrency: z.string().length(3).nullable(),
  isSalaryNegotiable: z.boolean(),
  city: z.string().nullable(),
  workMode: z.enum(workModes).nullable(),
  employmentType: z.enum(employmentTypes).nullable(),
  experienceLevel: z.enum(experienceLevels).nullable(),
  skills: z.array(z.string()),
  publishedAt: z.string().nullable(),
  sourceName: z.string().nullable(),
  matchScore: z.number().int().min(0).max(100),
  matchReasons: z.array(z.string()),
  isDemo: z.boolean(),
});

export type JobCard = z.infer<typeof jobCardSchema>;

export const feedResponseSchema = z.object({
  items: z.array(jobCardSchema),
  total: z.number().int(),
});

export type FeedResponse = z.infer<typeof feedResponseSchema>;
