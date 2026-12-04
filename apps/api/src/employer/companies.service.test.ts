import { describe, expect, it } from 'vitest';
import { slugifyCompany } from './companies.service';

describe('slugifyCompany', () => {
  it('транслитерирует кириллицу', () => {
    expect(slugifyCompany('Стопки Технологии')).toBe('stopki-tehnologii');
  });

  it('убирает лишние символы и приводит к нижнему регистру', () => {
    expect(slugifyCompany('  ООО "Ромашка"  ')).toBe('ooo-romashka');
  });

  it('не падает на пустом имени', () => {
    expect(slugifyCompany('!!!')).toBe('company');
  });

  it('ограничивает длину', () => {
    expect(slugifyCompany('a'.repeat(100)).length).toBeLessThanOrEqual(40);
  });
});
