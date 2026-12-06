export interface RuleInput {
  title: string;
  description?: string | null;
  companyName?: string | null;
}

export interface RuleResult {
  professionId: string | null;
  industryId: string | null;
  professionConfidence: number;
  industryConfidence: number;
  matched: string[];
}

const PROFESSION_KEYWORDS: Record<string, string[]> = {
  it: ['python', 'javascript', 'typescript', 'react', 'node', 'java', 'php', 'devops', 'qa', 'тестировщик', 'разработчик', 'frontend', 'backend', 'sql', 'docker', 'kubernetes', 'программист'],
  marketing: ['маркетолог', 'smm', 'seo', 'реклама', 'копирайтер', 'бренд', 'pr-', 'таргет'],
  sales: ['продаж', 'менеджер по продажам', 'account manager', 'кассир', 'клиентск', 'customer success'],
  design: ['дизайнер', 'figma', 'ux', 'ui', 'photoshop', 'иллюстратор', 'прототип'],
  finance: ['бухгалтер', 'финанс', 'аудит', 'экономист', 'банк', 'налог', 'кредит'],
  analytics: ['аналитик', 'bi-', 'data analyst', 'tableau', 'power bi', 'дашборд'],
  hr: ['рекрутер', 'hr', 'кадр', 'персонал', 'подбор персонала'],
  logistics: ['логист', 'водитель', 'склад', 'кладовщик', 'диспетчер', 'доставка', 'экспедитор'],
  production: ['инженер', 'токарь', 'сварщик', 'оператор станка', 'слесарь', 'монтажник', 'производств', 'электрослесарь', 'наладчик'],
  construction: ['строитель', 'прораб', 'архитектор', 'смета', 'ремонт', 'монтаж конструкций'],
  medicine: ['врач', 'медсестр', 'фармацевт', 'медицин', 'клиник', 'фельдшер'],
  education: ['учитель', 'преподаватель', 'репетитор', 'методист', 'образован', 'педагог', 'воспитатель'],
};

const INDUSTRY_KEYWORDS: Record<string, string[]> = {
  it: ['it', 'разработка по', 'софт', 'digital', 'технологи'],
  finance: ['банк', 'финанс', 'страхов', 'инвестиц'],
  medicine: ['клиник', 'медицин', 'фарм', 'больниц'],
  education: ['школ', 'образовательн', 'университет', 'колледж'],
  ecommerce: ['маркетплейс', 'интернет-магазин', 'ecommerce', 'торгов', 'ритейл'],
  construction: ['строитель', 'недвижим', 'застройщик'],
  tourism: ['туризм', 'отел', 'ресторан', 'гостиниц', 'кафе'],
  production: ['завод', 'производств', 'промышлен', 'комбинат'],
};

function score(
  text: string,
  keywords: Record<string, string[]>,
): { id: string; hits: number }[] {
  const haystack = text.toLowerCase();
  return Object.entries(keywords)
    .map(([id, words]) => ({
      id,
      hits: words.filter((word) => haystack.includes(word)).length,
    }))
    .filter((item) => item.hits > 0)
    .sort((a, b) => b.hits - a.hits);
}

function confidence(hits: number): number {
  return Math.min(0.9, 0.6 + (hits - 1) * 0.1);
}

/** Гибридная классификация: сначала правила, AI подключается отдельно. */
export function classifyByRules(input: RuleInput): RuleResult {
  const text = [input.title, input.description, input.companyName].filter(Boolean).join('\n');

  const professions = score(text, PROFESSION_KEYWORDS);
  const industries = score(text, INDUSTRY_KEYWORDS);

  const topProfession = professions[0];
  const topIndustry = industries[0];

  return {
    professionId: topProfession?.id ?? null,
    industryId: topIndustry?.id ?? null,
    professionConfidence: topProfession ? confidence(topProfession.hits) : 0,
    industryConfidence: topIndustry ? confidence(topIndustry.hits) : 0,
    matched: [...professions.slice(0, 2), ...industries.slice(0, 2)].map((item) => item.id),
  };
}
