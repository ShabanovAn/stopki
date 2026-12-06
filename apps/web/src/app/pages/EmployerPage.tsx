import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { EmploymentType, ExperienceLevel, WorkMode } from '@stopki/shared';
import {
  useCreateCompany,
  useCreateVacancy,
  useEmployerJobs,
  useEmployerState,
} from '../../features/employer/useEmployer';
import { ApiError } from '../../shared/lib/api-client';
import { Badge, Button, EmptyState, ErrorState, Field, SkeletonCard, TextInput } from '../../shared/ui';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Черновик',
  pending_moderation: 'На модерации',
  active: 'Опубликована',
  stale: 'Не подтверждена',
  closed: 'Закрыта',
  removed: 'Отклонена',
};

const MODE_OPTIONS: Array<{ value: WorkMode; label: string }> = [
  { value: 'remote', label: 'Удалённо' },
  { value: 'hybrid', label: 'Гибрид' },
  { value: 'office', label: 'Офис' },
];

const EMPLOYMENT_OPTIONS: Array<{ value: EmploymentType; label: string }> = [
  { value: 'full_time', label: 'Полная' },
  { value: 'part_time', label: 'Частичная' },
  { value: 'contract', label: 'Контракт' },
  { value: 'internship', label: 'Стажировка' },
];

const EXPERIENCE_OPTIONS: Array<{ value: ExperienceLevel; label: string }> = [
  { value: 'intern', label: 'Стажёр' },
  { value: 'junior', label: 'Junior' },
  { value: 'middle', label: 'Middle' },
  { value: 'senior', label: 'Senior' },
  { value: 'lead', label: 'Lead' },
];

export function EmployerPage() {
  const employer = useEmployerState();
  const jobs = useEmployerJobs();
  const createCompany = useCreateCompany();
  const createVacancy = useCreateVacancy();

  const [companyName, setCompanyName] = useState('');
  const [companyAbout, setCompanyAbout] = useState('');
  const [companySite, setCompanySite] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [city, setCity] = useState('');
  const [workMode, setWorkMode] = useState<WorkMode>('remote');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full_time');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('middle');
  const [skills, setSkills] = useState('');
  const [contactTelegram, setContactTelegram] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  if (employer.isPending) {
    return <SkeletonCard />;
  }

  if (employer.isError) {
    return <ErrorState onRetry={() => void employer.refetch()} />;
  }

  const company = employer.data?.company ?? null;

  const submitCompany = (): void => {
    setMessage(null);
    createCompany.mutate(
      {
        name: companyName.trim(),
        description: companyAbout.trim() || undefined,
        website: companySite.trim() || undefined,
      },
      {
        onError: (error) => setMessage(error instanceof ApiError ? error.message : 'Не удалось создать компанию'),
      },
    );
  };

  const submitVacancy = (): void => {
    setMessage(null);
    createVacancy.mutate(
      {
        title: title.trim(),
        description: description.trim(),
        salaryMin: salaryMin ? Number(salaryMin) : undefined,
        salaryMax: salaryMax ? Number(salaryMax) : undefined,
        salaryCurrency: 'RUB',
        city: city.trim() || undefined,
        workMode,
        employmentType,
        experienceLevel,
        skills: skills
          .split(',')
          .map((skill) => skill.trim())
          .filter(Boolean),
        contactTelegram: contactTelegram.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
      },
      {
        onSuccess: () => {
          setFormOpen(false);
          setTitle('');
          setDescription('');
          setSalaryMin('');
          setSalaryMax('');
          setCity('');
          setSkills('');
          setContactTelegram('');
          setContactEmail('');
          setMessage('Вакансия отправлена на модерацию');
        },
        onError: (error) => setMessage(error instanceof ApiError ? error.message : 'Не удалось создать вакансию'),
      },
    );
  };

  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        Кабинет работодателя
      </div>

      {!company && (
        <div className="rounded-[20px] border border-emerald/15 bg-surface-2 p-5">
          <h1 className="text-[18px] font-semibold">Создайте компанию</h1>
          <p className="mt-1 text-[12px] leading-snug text-ink-muted">
            Профиль компании увидят соискатели. Проверку компании проведёт модератор.
          </p>

          <div className="mt-4 space-y-3">
            <Field label="Название">
              <TextInput
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                placeholder="ООО «Компания»"
              />
            </Field>
            <Field label="О компании" hint="Необязательно">
              <textarea
                value={companyAbout}
                onChange={(event) => setCompanyAbout(event.target.value)}
                rows={3}
                maxLength={2000}
                className="w-full resize-none rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
                placeholder="Чем занимается компания"
              />
            </Field>
            <Field label="Сайт" hint="Необязательно">
              <TextInput
                value={companySite}
                onChange={(event) => setCompanySite(event.target.value)}
                placeholder="https://example.com"
              />
            </Field>

            {message && <p className="text-[12px] text-danger">{message}</p>}

            <Button
              fullWidth
              disabled={companyName.trim().length < 2}
              loading={createCompany.isPending}
              onClick={submitCompany}
            >
              Создать компанию
            </Button>
          </div>
        </div>
      )}

      {company && (
        <div className="space-y-4">
          <div className="rounded-[20px] border border-emerald/15 bg-surface-2 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-[18px] font-semibold">{company.name}</h1>
                <p className="mt-1 text-[12px] text-ink-muted">@{company.slug}</p>
              </div>
              <Badge
                tone={
                  company.verificationStatus === 'verified'
                    ? 'emerald'
                    : company.verificationStatus === 'pending'
                      ? 'gold'
                      : 'neutral'
                }
              >
                {company.verificationStatus === 'verified'
                  ? 'Проверена'
                  : company.verificationStatus === 'pending'
                    ? 'На проверке'
                    : 'Не проверена'}
              </Badge>
            </div>
            {company.description && (
              <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">{company.description}</p>
            )}
            <Button
              variant="secondary"
              size="m"
              className="mt-4"
              onClick={() => setFormOpen((open) => !open)}
            >
              {formOpen ? 'Свернуть форму' : 'Новая вакансия'}
            </Button>
          </div>

          {formOpen && (
            <div className="rounded-[20px] border border-emerald/15 bg-surface-2 p-5">
              <h2 className="text-[15px] font-semibold">Новая вакансия</h2>
              <div className="mt-3 space-y-3">
                <Field label="Должность">
                  <TextInput
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Frontend Developer"
                  />
                </Field>
                <Field label="Описание" hint="Минимум 50 символов">
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    rows={5}
                    maxLength={8000}
                    className="w-full resize-none rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
                    placeholder="Задачи, требования, условия"
                  />
                </Field>
                <div className="flex gap-2">
                  <Field label="Зарплата от">
                    <TextInput
                      value={salaryMin}
                      inputMode="numeric"
                      onChange={(event) => setSalaryMin(event.target.value.replace(/\D/g, ''))}
                      placeholder="200000"
                    />
                  </Field>
                  <Field label="до">
                    <TextInput
                      value={salaryMax}
                      inputMode="numeric"
                      onChange={(event) => setSalaryMax(event.target.value.replace(/\D/g, ''))}
                      placeholder="300000"
                    />
                  </Field>
                </div>
                <Field label="Город">
                  <TextInput value={city} onChange={(event) => setCity(event.target.value)} placeholder="Москва" />
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Формат">
                    <select
                      value={workMode}
                      onChange={(event) => setWorkMode(event.target.value as WorkMode)}
                      className="w-full rounded-xl border border-white/10 bg-surface-1 px-3 py-3 text-[13px] text-ink focus:border-emerald/50 focus:outline-none"
                    >
                      {MODE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Занятость">
                    <select
                      value={employmentType}
                      onChange={(event) => setEmploymentType(event.target.value as EmploymentType)}
                      className="w-full rounded-xl border border-white/10 bg-surface-1 px-3 py-3 text-[13px] text-ink focus:border-emerald/50 focus:outline-none"
                    >
                      {EMPLOYMENT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Опыт">
                    <select
                      value={experienceLevel}
                      onChange={(event) => setExperienceLevel(event.target.value as ExperienceLevel)}
                      className="w-full rounded-xl border border-white/10 bg-surface-1 px-3 py-3 text-[13px] text-ink focus:border-emerald/50 focus:outline-none"
                    >
                      {EXPERIENCE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label="Навыки" hint="Через запятую">
                  <TextInput
                    value={skills}
                    onChange={(event) => setSkills(event.target.value)}
                    placeholder="React, TypeScript, CSS"
                  />
                </Field>
                <div className="flex gap-2">
                  <Field label="Telegram для связи">
                    <TextInput
                      value={contactTelegram}
                      onChange={(event) => setContactTelegram(event.target.value)}
                      placeholder="@hr_manager"
                    />
                  </Field>
                  <Field label="Email для связи">
                    <TextInput
                      value={contactEmail}
                      onChange={(event) => setContactEmail(event.target.value)}
                      placeholder="hr@company.ru"
                    />
                  </Field>
                </div>

                {message && <p className="text-[12px] text-emerald-light">{message}</p>}

                <Button
                  fullWidth
                  disabled={title.trim().length < 3 || description.trim().length < 50}
                  loading={createVacancy.isPending}
                  onClick={submitVacancy}
                >
                  Отправить на модерацию
                </Button>
              </div>
            </div>
          )}

          <div>
            <h2 className="mb-2 text-[15px] font-semibold">Мои вакансии</h2>

            {jobs.isPending && <SkeletonCard />}
            {jobs.isError && <ErrorState onRetry={() => void jobs.refetch()} />}
            {jobs.data && jobs.data.items.length === 0 && (
              <EmptyState
                icon="inbox"
                title="Вакансий пока нет"
                description="Создайте первую вакансию — она уйдёт на модерацию и появится в стопке"
              />
            )}

            <div className="space-y-2.5">
              {jobs.data?.items.map((job) => (
                <Link
                  key={job.id}
                  to={`/employer/jobs/${job.id}`}
                  className="block rounded-2xl border border-white/10 bg-surface-1 px-4 py-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[15px] font-medium">{job.title}</p>
                    <Badge tone={job.status === 'active' ? 'emerald' : 'gold'}>
                      {STATUS_LABEL[job.status] ?? job.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[12px] text-ink-muted">
                    {job.city ?? 'Город не указан'} · отклики: {job.applicationsCount}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
