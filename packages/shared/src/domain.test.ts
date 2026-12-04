import { describe, expect, it } from 'vitest';
import { MAX_TITLES, onboardingSchema } from './domain';

const valid = {
  titles: ['Frontend Developer'],
  workModes: ['remote'] as const,
};

describe('onboardingSchema', () => {
  it('принимает минимальный валидный payload и подставляет валюту', () => {
    const result = onboardingSchema.parse({ ...valid, workModes: [...valid.workModes] });
    expect(result.salaryCurrency).toBe('RUB');
    expect(result.titles).toEqual(['Frontend Developer']);
  });

  it('требует хотя бы одну должность', () => {
    const result = onboardingSchema.safeParse({ ...valid, titles: [], workModes: ['remote'] });
    expect(result.success).toBe(false);
  });

  it('ограничивает число должностей', () => {
    const titles = Array.from({ length: MAX_TITLES + 1 }, (_, i) => `Должность ${i}`);
    const result = onboardingSchema.safeParse({ ...valid, titles, workModes: ['remote'] });
    expect(result.success).toBe(false);
  });

  it('не пропускает минимум больше максимума', () => {
    const result = onboardingSchema.safeParse({
      ...valid,
      workModes: ['remote'],
      salaryMin: 300_000,
      salaryMax: 100_000,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['salaryMax']);
    }
  });

  it('отклоняет неизвестный формат работы', () => {
    const result = onboardingSchema.safeParse({ ...valid, workModes: ['moon'] });
    expect(result.success).toBe(false);
  });

  it('обрезает пробелы в должностях', () => {
    const result = onboardingSchema.parse({
      titles: ['  Frontend Developer  '],
      workModes: ['remote'],
    });
    expect(result.titles[0]).toBe('Frontend Developer');
  });
});
