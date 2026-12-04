import type { HhVacancy } from './hh.normalize';

/**
 * Фикстуры повторяют структуру ответа api.hh.ru.
 * Нужны для разработки без сети и для тестов; выдаются за живые данные только
 * при явном HH_FIXTURES=true и в production этот флаг запрещён.
 */
export const HH_FIXTURES: HhVacancy[] = [
  {
    id: '100000001',
    name: 'Frontend-разработчик (React)',
    alternate_url: 'https://hh.ru/vacancy/100000001',
    published_at: '2026-12-03T09:15:00+0300',
    archived: false,
    employer: { name: 'Яндекс.Технологии' },
    area: { name: 'Москва' },
    salary: { from: 220000, to: 320000, currency: 'RUR', gross: false },
    snippet: {
      responsibility: 'Разработка интерфейсов внутренних сервисов на React и TypeScript.',
      requirement: 'Опыт от 3 лет, знание React, TypeScript, современных инструментов сборки.',
    },
    schedule: { id: 'remote' },
    employment: { id: 'full' },
    experience: { id: 'between3And6' },
    key_skills: [{ name: 'React' }, { name: 'TypeScript' }, { name: 'CSS' }],
  },
  {
    id: '100000002',
    name: 'Аналитик данных',
    alternate_url: 'https://hh.ru/vacancy/100000002',
    published_at: '2026-12-02T12:40:00+0300',
    archived: false,
    employer: { name: 'Ozon' },
    area: { name: 'Санкт-Петербург' },
    salary: { from: 180000, to: 250000, currency: 'RUR' },
    snippet: {
      responsibility: 'Построение витрин данных и дашбордов, поддержка продуктовых команд метриками.',
      requirement: 'SQL, Python, опыт работы с BI-инструментами.',
    },
    schedule: { id: 'fullDay' },
    employment: { id: 'full' },
    experience: { id: 'between1And3' },
    key_skills: [{ name: 'SQL' }, { name: 'Python' }, { name: 'Tableau' }],
  },
  {
    id: '100000003',
    name: 'DevOps-инженер',
    alternate_url: 'https://hh.ru/vacancy/100000003',
    published_at: '2026-12-01T08:05:00+0300',
    archived: false,
    employer: { name: 'СберТех' },
    area: { name: 'Москва' },
    salary: { from: 250000, to: 350000, currency: 'RUR' },
    snippet: {
      responsibility: 'Поддержка Kubernetes-кластеров, автоматизация деплоя, мониторинг.',
      requirement: 'Kubernetes, Terraform, Linux, опыт дежурств.',
    },
    schedule: { id: 'flexible' },
    employment: { id: 'full' },
    experience: { id: 'moreThan6' },
    key_skills: [{ name: 'Kubernetes' }, { name: 'Terraform' }, { name: 'Linux' }],
  },
];
