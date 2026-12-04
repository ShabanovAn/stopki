import type { TrudvsemVacancy } from './trudvsem.normalize';

/** Реальные записи открытых данных Трудвсема, сокращённые до нужных полей. */
export const TRUDVSEM_FIXTURES: TrudvsemVacancy[] = [
  {
    id: '37c0968a-78fe-11f0-9682-efc3bb2eec02',
    'job-name': 'Электрослесарь / Слесарь- электрик',
    'date_modify': '2026-12-04T13:39:59+0300',
    'creation-date': '2025-08-14',
    vac_url:
      'https://trudvsem.ru/vacancy/card/1237700152447/37c0968a-78fe-11f0-9682-efc3bb2eec02',
    salary: 'от 65000',
    salary_min: 65000,
    salary_max: 70000,
    currency: '«руб.»',
    employment: 'Полная занятость',
    schedule: 'Сменная работа',
    duty:
      'Монтаж, демонтаж, ремонт, опробование и техническое обслуживание электрической части машин, узлов и механизмов средней сложности',
    requirements: 'Наличие профессионального образования',
    region: { name: 'Тульская область' },
    company: { name: 'ООО "ИЗВЛ"' },
    requirement: { experience: 1 },
    addresses: {
      address: [{ location: 'Тульская область, Щекинский район, г Щекино, Песочная улица, 16А' }],
    },
    skills: ['Монтаж, установка электрооборудования', 'Работы электромонтажные'],
  },
  {
    id: 'a1b2c3d4-1111-2222-3333-444455556666',
    'job-name': 'Frontend-разработчик',
    'date_modify': '2026-12-03T10:15:00+0300',
    'creation-date': '2026-11-20',
    vac_url: 'https://trudvsem.ru/vacancy/card/7700000001/a1b2c3d4-1111-2222-3333-444455556666',
    salary: 'от 180000 до 250000',
    salary_min: 180000,
    salary_max: 250000,
    currency: '«руб.»',
    employment: 'Полная занятость',
    schedule: 'Удалённая работа',
    duty: 'Разработка интерфейсов на React и TypeScript, участие в дизайн-ревью',
    requirements: 'Опыт от 3 лет, знание React, TypeScript, CSS',
    region: { name: 'Москва' },
    company: { name: 'ООО «Технологии»' },
    requirement: { experience: 3 },
    skills: ['React', 'TypeScript', 'CSS', 'React'],
  },
];
