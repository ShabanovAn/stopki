import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../shared/lib/api-client';
import { openExternalLink, hapticImpact } from '../../shared/lib/telegram';
import { Button, EmptyState, Icon } from '../../shared/ui';
import { useJob, useJobActions } from '../../features/jobs/useJob';
import { ApplySheet } from '../../features/applications/ApplySheet';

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

const CURRENCY_SYMBOL: Record<string, string> = {
  RUB: '₽',
  KZT: '₸',
  BYN: 'Br',
  UZS: 'soʻm',
  USD: '$',
  EUR: '€',
};

function formatMoney(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function salaryLabel(job: {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  isSalaryNegotiable: boolean;
}): string {
  if (job.isSalaryNegotiable) {
    return 'Зарплата по договорённости';
  }
  const symbol = job.salaryCurrency ? (CURRENCY_SYMBOL[job.salaryCurrency] ?? job.salaryCurrency) : '';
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

function applicationsWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return 'отклик';
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return 'отклика';
  }
  return 'откликов';
}

function formatDate(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function JobDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const job = useJob(id);
  const actions = useJobActions(id);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const viewed = useRef(false);

  useEffect(() => {
    if (!viewed.current) {
      viewed.current = true;
      void actions.recordView();
    }
  }, [actions]);

  if (job.isPending) {
    return (
      <div className="space-y-3 pt-1">
        <div className="skeleton h-8 w-40 rounded-lg" />
        <div className="skeleton h-40 w-full rounded-[20px]" />
        <div className="skeleton h-24 w-full rounded-[20px]" />
      </div>
    );
  }

  if (job.isError || !job.data) {
    const notFound = job.error instanceof ApiError && job.error.status === 404;
    return (
      <EmptyState
        icon={notFound ? 'search' : 'lock'}
        title={notFound ? 'Вакансия не найдена' : 'Не удалось загрузить вакансию'}
        description={
          notFound ? 'Возможно, её сняли или ссылка устарела' : 'Проверьте соединение и попробуйте снова'
        }
        action={
          <Button size="m" onClick={() => navigate(-1)}>
            Назад
          </Button>
        }
      />
    );
  }

  const data = job.data;
  const isClosed = data.status === 'closed' || data.status === 'removed';
  const isStale = data.status === 'stale';
  const application = data.application;
  const applied = application?.status === 'sent';
  const redirected = application?.status === 'redirected';

  const apply = async (): Promise<void> => {
    setBusy(true);
    setMessage(null);
    try {
      const result = await actions.apply();
      if (result.redirectUrl) {
        openExternalLink(result.redirectUrl);
        setMessage('Открыли первоисточник. После отправки отметьте это вручную.');
      } else {
        setMessage('Отклик отправлен работодателю');
      }
      hapticImpact('medium');
      actions.refresh();
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Не удалось отправить отклик');
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (): Promise<void> => {
    if (!application) {
      return;
    }
    setBusy(true);
    try {
      await actions.confirmManual(application.id);
      setMessage('Отмечено как отправленное');
      actions.refresh();
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Не удалось подтвердить отклик');
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (): Promise<void> => {
    try {
      if (data.isFavorite) {
        await actions.removeFavorite();
      } else {
        await actions.addFavorite();
      }
      hapticImpact('light');
      actions.refresh();
    } catch {
      setMessage('Не удалось обновить избранное');
    }
  };

  return (
    <section className="flex flex-1 flex-col pb-44 pt-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Назад"
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-ink-muted"
        >
          <Icon name="chevron-right" size={18} className="rotate-180" />
        </button>
        <span className="text-[13px] text-ink-muted">Вакансия</span>
      </div>

      {(isClosed || isStale) && (
        <div
          className={`mt-3 rounded-xl border px-4 py-3 text-[12px] ${
            isClosed
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-gold/30 bg-gold/10 text-gold'
          }`}
        >
          {isClosed
            ? 'Вакансия закрыта или снята источником'
            : 'Источник давно не подтверждал актуальность — проверьте детали'}
        </div>
      )}

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald/10 text-[17px] font-semibold text-emerald-light">
            {data.company.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-medium">{data.company}</p>
            <p className="truncate text-[11px] text-ink-muted">{data.sourceName ?? 'Источник не указан'}</p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-emerald/15 px-2.5 py-1 text-[12px] font-semibold text-emerald-light">
          {data.matchScore}%
        </span>
      </div>

      <h1 className="mt-4 text-[24px] font-semibold leading-tight">{data.title}</h1>
      <p className="mt-1 text-[17px] font-semibold text-emerald">{salaryLabel(data)}</p>

      <p className="mt-2 text-[12px] text-ink-muted">
        {[data.city, data.workMode ? WORK_MODE_LABEL[data.workMode] : null, data.employmentType ? EMPLOYMENT_LABEL[data.employmentType] : null]
          .filter(Boolean)
          .join(' · ')}
      </p>

      {(data.premium || data.applicationsCount > 0 || data.verified) && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {data.verified && (
            <span className="rounded-full border border-emerald/30 bg-emerald/10 px-2.5 py-1 text-[11px] font-medium text-emerald-light">
              ✓ Проверено
            </span>
          )}
          {data.premium && (
            <span className="rounded-full bg-gold/15 px-2.5 py-1 text-[11px] font-medium text-gold">
              Премиум
            </span>
          )}
          {data.applicationsCount > 0 && (
            <span className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-ink-muted">
              {data.applicationsCount} {applicationsWord(data.applicationsCount)} через Стопки
            </span>
          )}
        </div>
      )}

      {data.ownerType === 'platform' && (data.contactTelegram || data.contactEmail) && (
        <div className="mt-4 rounded-2xl border border-emerald/20 bg-emerald/5 px-4 py-3">
          <p className="text-[12px] font-medium text-emerald-light">Контакты работодателя</p>
          <div className="mt-1.5 space-y-1 text-[13px]">
            {data.contactTelegram && (
              <a
                href={`https://t.me/${data.contactTelegram.replace(/^@/, '')}`}
                target="_blank"
                rel="noreferrer"
                className="block text-ink"
              >
                {data.contactTelegram}
              </a>
            )}
            {data.contactEmail && (
              <a href={`mailto:${data.contactEmail}`} className="block text-ink">
                {data.contactEmail}
              </a>
            )}
          </div>
        </div>
      )}

      {data.matchReasons.length > 0 && (
        <div className="mt-4 rounded-2xl border border-emerald/20 bg-emerald/5 px-4 py-3">
          <p className="text-[12px] font-medium text-emerald-light">Почему подходит</p>
          <ul className="mt-1 space-y-1">
            {data.matchReasons.map((reason) => (
              <li key={reason} className="text-[12px] leading-snug text-ink-muted">
                · {reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="mt-5">
        <h2 className="text-[15px] font-semibold">О вакансии</h2>
        <div className="mt-2 space-y-2">
          {data.description.split('\n').filter(Boolean).map((paragraph) => (
            <p key={paragraph.slice(0, 40)} className="text-[13px] leading-relaxed text-ink-muted">
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      {data.skills.length > 0 && (
        <section className="mt-5">
          <h2 className="text-[15px] font-semibold">Навыки</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {data.skills.map((skill) => (
              <span key={skill} className="rounded-full border border-white/10 px-2.5 py-1 text-[12px] text-ink-muted">
                {skill}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5 rounded-2xl border border-white/10 bg-surface-1 px-4 py-3">
        <h2 className="text-[13px] font-semibold">Источник</h2>
        <dl className="mt-2 space-y-1 text-[12px] text-ink-muted">
          <div className="flex justify-between gap-3">
            <dt>Площадка</dt>
            <dd className="text-right text-ink">{data.sourceName ?? 'не указана'}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Опубликовано</dt>
            <dd className="text-right text-ink">{formatDate(data.sourcePublishedAt)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Проверено</dt>
            <dd className="text-right text-ink">{formatDate(data.lastCheckedAt)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Отклик</dt>
            <dd className="text-right text-ink">
              {data.ownerType === 'platform' ? 'внутри платформы' : 'на сайте источника'}
            </dd>
          </div>
        </dl>
      </section>

      {message && (
        <p
          role="status"
          className="mt-4 rounded-xl border border-emerald/25 bg-emerald/10 px-4 py-3 text-[12px] text-emerald-light"
        >
          {message}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-20 mx-auto w-full max-w-[480px] border-t border-white/5 bg-bg/90 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void toggleFavorite()}
            aria-label={data.isFavorite ? 'Убрать из избранного' : 'Сохранить в избранное'}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
              data.isFavorite
                ? 'border-emerald/60 bg-emerald/15 text-emerald-light'
                : 'border-white/10 text-ink-muted'
            }`}
          >
            <Icon name="heart" size={20} filled={data.isFavorite} />
          </button>

          {isClosed ? (
            <Button variant="ghost" disabled className="flex-1">
              Вакансия закрыта
            </Button>
          ) : data.ownerType === 'platform' ? (
            <Button
              className="flex-1"
              disabled={applied}
              loading={busy}
              onClick={() => setApplyOpen(true)}
            >
              {applied ? 'Отклик отправлен' : 'Откликнуться'}
            </Button>
          ) : applied ? (
            <Button variant="ghost" disabled className="flex-1">
              Отклик отправлен (подтверждён вами)
            </Button>
          ) : redirected ? (
            <div className="flex flex-1 gap-2">
              <Button
                variant="secondary"
                size="m"
                className="flex-1 py-3.5"
                onClick={() => data.sourceUrl && openExternalLink(data.sourceUrl)}
              >
                Первоисточник
              </Button>
              <Button className="flex-1" loading={busy} onClick={() => void confirm()}>
                Отметить отправленным
              </Button>
            </div>
          ) : (
            <Button className="flex-1" loading={busy} onClick={() => void apply()}>
              {busy ? 'Открываем…' : 'Перейти к отклику'}
            </Button>
          )}
        </div>
      </div>

      {applyOpen && (
        <ApplySheet
          jobId={data.id}
          open={applyOpen}
          onClose={() => setApplyOpen(false)}
          onApplied={() => {
            actions.refresh();
            setMessage('Отклик отправлен работодателю');
          }}
        />
      )}
    </section>
  );
}

