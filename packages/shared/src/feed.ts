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
  verified: z.boolean().default(false),
});

export type JobCard = z.infer<typeof jobCardSchema>;

export const feedResponseSchema = z.object({
  items: z.array(jobCardSchema),
  total: z.number().int(),
  nextCursor: z.string().nullable(),
});

export type FeedResponse = z.infer<typeof feedResponseSchema>;

/** Решения в стопке, которые влияют на выдачу. */
export const decisiveSignals = ['save', 'skip'] as const;
export type DecisiveSignal = (typeof decisiveSignals)[number];

export const recordSignalsSchema = z.object({
  signals: z
    .array(
      z.object({
        jobId: z.uuid(),
        kind: z.enum(decisiveSignals),
      }),
    )
    .min(1, 'Нужен хотя бы один сигнал')
    .max(20, 'Не больше 20 сигналов за раз'),
});

export type RecordSignalsInput = z.infer<typeof recordSignalsSchema>;

/** Избранное: карточка вакансии + личная заметка и дата сохранения. */
export const favoriteItemSchema = jobCardSchema.extend({
  note: z.string().nullable(),
  savedAt: z.string(),
});

export type FavoriteItem = z.infer<typeof favoriteItemSchema>;

export const favoritesResponseSchema = z.object({
  items: z.array(favoriteItemSchema),
  total: z.number().int(),
  nextCursor: z.string().nullable(),
});

export type FavoritesResponse = z.infer<typeof favoritesResponseSchema>;

export const favoriteNoteSchema = z.object({
  note: z.string().max(500, 'Заметка не длиннее 500 символов').nullable(),
});

export type FavoriteNoteInput = z.infer<typeof favoriteNoteSchema>;

