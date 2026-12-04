import { z } from 'zod';

export const workModes = ['office', 'hybrid', 'remote'] as const;
export type WorkMode = (typeof workModes)[number];

export const employmentTypes = [
  'full_time',
  'part_time',
  'contract',
  'internship',
  'freelance',
] as const;
export type EmploymentType = (typeof employmentTypes)[number];

export const experienceLevels = [
  'intern',
  'junior',
  'middle',
  'senior',
  'lead',
  'executive',
] as const;
export type ExperienceLevel = (typeof experienceLevels)[number];

export const currencies = ['RUB', 'KZT', 'BYN', 'UZS', 'USD', 'EUR'] as const;
export type Currency = (typeof currencies)[number];

/** Максимальное число выбранных должностей на онбординге. */
export const MAX_TITLES = 10;
/** Максимальное число навыков в профиле. */
export const MAX_SKILLS = 30;

const salary = z
  .number()
  .int('Зарплата указывается целым числом')
  .min(0, 'Зарплата не может быть отрицательной')
  .max(100_000_000, 'Слишком большая сумма');

export const onboardingSchema = z
  .object({
    titles: z
      .array(z.string().trim().min(2).max(80))
      .min(1, 'Выберите хотя бы одну должность')
      .max(MAX_TITLES, `Не больше ${MAX_TITLES} должностей`),
    skills: z.array(z.string().trim().min(1).max(60)).max(MAX_SKILLS).optional(),
    city: z.string().trim().max(100).optional(),
    countryCode: z
      .string()
      .regex(/^[A-Z]{2}$/, 'Код страны — две заглавные буквы')
      .optional(),
    workModes: z
      .array(z.enum(workModes))
      .min(1, 'Выберите хотя бы один формат работы')
      .max(workModes.length),
    salaryMin: salary.optional(),
    salaryMax: salary.optional(),
    salaryCurrency: z.enum(currencies).default('RUB'),
    experienceYears: z.number().min(0).max(60).optional(),
  })
  .refine(
    (value) => value.salaryMin === undefined || value.salaryMax === undefined || value.salaryMin <= value.salaryMax,
    { message: 'Минимальная зарплата не может быть больше максимальной', path: ['salaryMax'] },
  );

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/** Предпочтения в том виде, в котором они отдаются на клиент для редактирования. */
export const preferencesSchema = z.object({
  titles: z.array(z.string()),
  skills: z.array(z.string()),
  city: z.string().nullable(),
  countryCode: z.string().nullable(),
  workModes: z.array(z.enum(workModes)),
  salaryMin: z.number().int().nullable(),
  salaryMax: z.number().int().nullable(),
  salaryCurrency: z.enum(currencies),
  experienceYears: z.number().nullable(),
});

export type OnboardingPreferences = z.infer<typeof preferencesSchema>;

export const onboardingStateSchema = z.object({
  completed: z.boolean(),
  preferences: preferencesSchema.nullable(),
});

export type OnboardingState = z.infer<typeof onboardingStateSchema>;

/** Публичный профиль пользователя (ответ GET /me). */
export const meSchema = z.object({
  id: z.string().uuid(),
  telegramUserId: z.number().int().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  username: z.string().nullable(),
  languageCode: z.string(),
  roles: z.array(z.enum(['job_seeker', 'employer', 'moderator', 'admin', 'sysadmin'])),
  onboardingCompleted: z.boolean(),
  plan: z.enum(['free', 'pro']),
});
export type Me = z.infer<typeof meSchema>;
