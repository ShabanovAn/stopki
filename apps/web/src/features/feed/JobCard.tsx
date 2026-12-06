import { Link } from 'react-router-dom';
import type { JobCard as JobCardData } from '@stopki/shared';

const WORK_MODE_LABEL: Record<string, string> = {
  office: 'Офис',
  hybrid: 'Гибрид',
  remote: 'Удалённо',
};

const EMPLOYMENT_LABEL: Record<string, string> = {
  full_time: 'Полная занятость',
  part_time: 'Частичная занятость',
  contract: 'Контракт',
  internship: 'Стажировка',
  freelance: 'Фриланс',
};

function formatMoney(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

const CURRENCY_SYMBOL: Record<string, string> = {
  RUB: '₽',
  KZT: '₸',
  BYN: 'Br',
  UZS: 'soʻm',
  USD: '$',
  EUR: '€',
};

function salaryLabel(job: JobCardData): string {
  const symbol = job.salaryCurrency ? (CURRENCY_SYMBOL[job.salaryCurrency] ?? job.salaryCurrency) : '';
  if (job.isSalaryNegotiable) {
    return 'Зарплата по договорённости';
  }
  if (job.salaryMin && job.salaryMax) {
    return `${formatMoney(job.salaryMin)} – ${formatMoney(job.salaryMax)} ${symbol}`.trim();
  }
  if (job.salaryMin) {
    return `от ${formatMoney(job.salaryMin)} ${symbol}`.trim();
  }
  if (job.salaryMax) {
    return `до ${formatMoney(job.salaryMax)} ${symbol}`.trim();
  }
  return 'Зарплата не указана';
}

function relativeTime(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) {
    return `${Math.max(1, minutes)} мин назад`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} ч назад`;
  }
  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} дн назад`;
  }
  return `${Math.floor(days / 7)} нед назад`;
}

export function JobCardBody({ job }: { job: JobCardData }) {
  const meta = [job.city, job.workMode ? WORK_MODE_LABEL[job.workMode] : null, job.employmentType ? EMPLOYMENT_LABEL[job.employmentType] : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="rounded-[20px] border border-emerald/15 bg-surface-2 p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald/10 text-[15px] font-semibold text-emerald-light">
            {job.company.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-ink">{job.company}</p>
            <p className="truncate text-[11px] text-ink-muted">
              {job.sourceName ?? 'Источник не указан'}
              {job.verified && (
                <span className="ml-1.5 inline-flex items-center gap-0.5 text-emerald-light">
                  ✓ Проверено
                </span>
              )}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full bg-emerald/15 px-2.5 py-1 text-[12px] font-semibold text-emerald-light">
          {job.matchScore}%
        </span>
      </div>

      <h2 className="mt-3 text-[19px] font-semibold leading-snug">{job.title}</h2>
      <p className="mt-1 text-[15px] font-semibold text-emerald">{salaryLabel(job)}</p>
      <p className="mt-1 text-[12px] text-ink-muted">{meta}</p>

      {job.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 4).map((skill) => (
            <span key={skill} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-ink-muted">
              {skill}
            </span>
          ))}
        </div>
      )}

      <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">{job.description}</p>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-ink-muted/80">
        <span>{relativeTime(job.publishedAt)}</span>
        {job.isDemo && <span className="rounded-full border border-gold/25 px-2 py-0.5 text-gold/80">демо</span>}
      </div>

      {job.matchReasons.length > 0 && (
        <p className="mt-3 border-t border-white/5 pt-3 text-[11px] leading-relaxed text-emerald-light/80">
          {job.matchReasons.slice(0, 3).join(' · ')}
        </p>
      )}
    </div>
  );
}

export function JobCard({ job, to }: { job: JobCardData; to?: string }) {
  if (to) {
    return (
      <Link to={to} className="block">
        <JobCardBody job={job} />
      </Link>
    );
  }

  return (
    <article className="h-full">
      <JobCardBody job={job} />
    </article>
  );
}

