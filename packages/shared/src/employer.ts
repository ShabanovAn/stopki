import { z } from 'zod';
import { applicationStatuses } from './jobs';
import {
  currencies,
  employmentTypes,
  experienceLevels,
  workModes,
  MAX_SKILLS,
} from './domain';

export const companyVerificationStatuses = ['unverified', 'pending', 'verified', 'rejected'] as const;

export const companySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  website: z.string().nullable(),
  verificationStatus: z.enum(companyVerificationStatuses),
});

export type Company = z.infer<typeof companySchema>;

export const employerStateSchema = z.object({
  company: companySchema.nullable(),
});

export type EmployerState = z.infer<typeof employerStateSchema>;

export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'Название минимум 2 символа').max(120),
  description: z.string().trim().max(2000).optional(),
  website: z.url('Ссылка должна быть валидным URL').max(300).optional(),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;

export const vacancyInputSchema = z
  .object({
    title: z.string().trim().min(3, 'Название минимум 3 символа').max(120),
    description: z.string().trim().min(50, 'Описание минимум 50 символов').max(8000),
    salaryMin: z.number().int().min(0).max(100_000_000).optional(),
    salaryMax: z.number().int().min(0).max(100_000_000).optional(),
    salaryCurrency: z.enum(currencies).default('RUB'),
    city: z.string().trim().max(100).optional(),
    workMode: z.enum(workModes).default('remote'),
    employmentType: z.enum(employmentTypes).default('full_time'),
    experienceLevel: z.enum(experienceLevels).default('middle'),
    skills: z.array(z.string().trim().min(1).max(60)).max(MAX_SKILLS).default([]),
    contactTelegram: z.string().trim().max(100).optional(),
    contactEmail: z.email().max(200).optional(),
  })
  .refine(
    (value) =>
      value.salaryMin === undefined || value.salaryMax === undefined || value.salaryMin <= value.salaryMax,
    { message: 'Минимальная зарплата не может быть больше максимальной', path: ['salaryMax'] },
  );

export type VacancyInput = z.infer<typeof vacancyInputSchema>;

export const employerJobSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  status: z.string(),
  city: z.string().nullable(),
  workMode: z.string().nullable(),
  salaryMin: z.number().int().nullable(),
  salaryMax: z.number().int().nullable(),
  salaryCurrency: z.string().nullable(),
  createdAt: z.string(),
  applicationsCount: z.number().int(),
});

export type EmployerJob = z.infer<typeof employerJobSchema>;

export const employerJobsSchema = z.object({
  items: z.array(employerJobSchema),
  total: z.number().int(),
});

export type EmployerJobs = z.infer<typeof employerJobsSchema>;

export const employerApplicationSchema = z.object({
  id: z.uuid(),
  status: z.enum(applicationStatuses),
  channel: z.string(),
  createdAt: z.string(),
  confirmedAt: z.string().nullable(),
  confirmationSource: z.string().nullable(),
  coverLetter: z.string().nullable(),
  applicantFirstName: z.string().nullable(),
});

export type EmployerApplication = z.infer<typeof employerApplicationSchema>;

export const employerApplicationsSchema = z.object({
  items: z.array(employerApplicationSchema),
  total: z.number().int(),
});

export type EmployerApplications = z.infer<typeof employerApplicationsSchema>;

export const jobEventSchema = z.object({
  id: z.uuid(),
  type: z.string(),
  payload: z.unknown().nullable(),
  createdAt: z.string(),
});

export const jobEventsSchema = z.object({ items: z.array(jobEventSchema) });
export type JobEvents = z.infer<typeof jobEventsSchema>;

export const employerJobDetailSchema = employerJobSchema.extend({
  description: z.string(),
  skills: z.array(z.string()),
  events: z.array(jobEventSchema),
});

export type EmployerJobDetail = z.infer<typeof employerJobDetailSchema>;

export const moderationDecisionSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
