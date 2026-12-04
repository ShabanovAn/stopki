import { z } from 'zod';

export const planCodes = ['free', 'pro'] as const;

export const planLimitsSchema = z.object({
  aiRequestsPerMonth: z.number().int(),
  favorites: z.number().int(),
  resumeVersions: z.number().int(),
  savedSearches: z.number().int(),
  advancedFilters: z.boolean(),
});

export type PlanLimits = z.infer<typeof planLimitsSchema>;

export const entitlementsSchema = z.object({
  plan: z.enum(planCodes),
  planName: z.string(),
  limits: planLimitsSchema,
  usage: z.object({
    aiUsed: z.number().int(),
    favorites: z.number().int(),
    resumeVersions: z.number().int(),
    savedSearches: z.number().int(),
  }),
  validUntil: z.string().nullable(),
});

export type Entitlements = z.infer<typeof entitlementsSchema>;

export const grantEntitlementSchema = z.object({
  plan: z.enum(planCodes),
  validUntil: z.iso.datetime().optional(),
});
