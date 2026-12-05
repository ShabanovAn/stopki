import { z } from 'zod';

export const taxonomyItemSchema = z.object({
  id: z.string(),
  nameRu: z.string(),
});

export type TaxonomyItem = z.infer<typeof taxonomyItemSchema>;

export const taxonomyResponseSchema = z.object({ items: z.array(taxonomyItemSchema) });
export type TaxonomyResponse = z.infer<typeof taxonomyResponseSchema>;

export const PROFESSION_NAMES_RU: Record<string, string> = {
  it: 'IT, разработка, телеком',
  marketing: 'Маркетинг, реклама, PR',
  sales: 'Продажи, обслуживание клиентов',
  design: 'Дизайн',
  finance: 'Финансы, бухгалтерия, банки',
  analytics: 'Аналитика, данные',
  hr: 'HR, кадры, рекрутинг',
  logistics: 'Логистика, транспорт, склад',
  production: 'Производство, рабочий персонал',
  construction: 'Строительство, недвижимость',
  medicine: 'Медицина, фармацевтика',
  education: 'Наука, образование',
};

export const INDUSTRY_NAMES_RU: Record<string, string> = {
  it: 'IT',
  finance: 'Финансы',
  medicine: 'Медицина',
  education: 'Образование',
  ecommerce: 'E-commerce',
  construction: 'Строительство',
  tourism: 'Туризм',
  production: 'Производство',
};
