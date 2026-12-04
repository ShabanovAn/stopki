import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCloseJob, useEmployerApplications, useEmployerJob } from '../../features/employer/useEmployer';
import { Badge, Button, EmptyState, ErrorState, Icon, SkeletonCard } from '../../shared/ui';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Черновик',
  pending_moderation: 'На модерации',
  active: 'Опубликована',
  stale: 'Не подтверждена',
  closed: 'Закрыта',
  removed: 'Отклонена',
};

const EVENT_LABEL: Record<string, string> = {
  created: 'Вакансия создана',
  edited: 'Вакансия изменена',
  closed: 'Вакансия закрыта',
  moderated: 'Решение модератора',
};

const APPLICATION_STATUS: Record<string, string> = {
  sent: 'Отправлен',
  redirected: 'Переход на источник',
  responded: 'Есть ответ',
  closed: 'Закрыт',
  cancelled: 'Отменён',
  draft: 'Черновик',
};

const WORK_MODE_LABEL: Record<string, string> = {
  office: 'Офис',
  hybrid: 'Гибрид',
  remote: 'Удалённо',
};

export function EmployerJobPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const job = useEmployerJob(id);
  const applications = useEmployerApplications(id);
  const closeJob = useCloseJob(id);
  const [confirming, setConfirming] = useState(false);

  if (job.isPending) {
    return <SkeletonCard />;
  }

  if (job.isError || !job.data) {
    return (
      <EmptyState
        icon="search"
        title="Вакансия не найдена"
        action={
          <Button size="m" onClick={() => navigate('/employer')}>
            В кабинет
          </Button>
        }
      />
    );
  }

  const data = job.data;

  return (
    <section className="flex flex-1 flex-col pt-1 pb-8">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Назад"
          onClick={() => navigate('/employer')}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-ink-muted"
        >
          <Icon name="chevron-right" size={18} className="rotate-180" />
        </button>
        <span className="text-[13px] text-ink-muted">Вакансия компании</span>
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <h1 className="text-[22px] font-semibold leading-tight">{data.title}</h1>
        <Badge tone={data.status === 'active' ? 'emerald' : 'gold'}>
          {STATUS_LABEL[data.status] ?? data.status}
        </Badge>
      </div>

      <p className="mt-1 text-[13px] text-ink-muted">
        {[data.city, data.workMode ? (WORK_MODE_LABEL[data.workMode] ?? data.workMode) : null]
          .filter(Boolean)
          .join(' · ')}
        {' · '}отклики: {data.applicationsCount}
      </p>

      <p className="mt-4 whitespace-pre-line text-[13px] leading-relaxed text-ink-muted">{data.description}</p>

      {data.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {data.skills.map((skill) => (
            <span key={skill} className="rounded-full border border-white/10 px-2.5 py-1 text-[12px] text-ink-muted">
              {skill}
            </span>
          ))}
        </div>
      )}

      {(data.status === 'active' || data.status === 'pending_moderation') && (
        <div className="mt-4">
          {confirming ? (
            <div className="flex gap-2">
              <Button variant="ghost" size="m" onClick={() => setConfirming(false)}>
                Отмена
              </Button>
              <Button
                variant="destructive"
                size="m"
                loading={closeJob.isPending}
                onClick={() => closeJob.mutate(undefined, { onSuccess: () => setConfirming(false) })}
              >
                Точно закрыть
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="m" onClick={() => setConfirming(true)}>
              Закрыть вакансию
            </Button>
          )}
        </div>
      )}

      <section className="mt-6">
        <h2 className="text-[15px] font-semibold">Отклики</h2>
        <div className="mt-2 space-y-2">
          {applications.isPending && <SkeletonCard />}
          {applications.isError && <ErrorState onRetry={() => void applications.refetch()} />}
          {applications.data && applications.data.items.length === 0 && (
            <EmptyState
              icon="inbox"
              title="Откликов пока нет"
              description="Когда кандидат откликнется, он появится здесь"
            />
          )}
          {applications.data?.items.map((application) => (
            <div key={application.id} className="rounded-2xl border border-white/10 bg-surface-1 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] font-medium">{application.applicantFirstName ?? 'Соискатель'}</p>
                <Badge tone={application.status === 'sent' ? 'emerald' : 'neutral'}>
                  {APPLICATION_STATUS[application.status] ?? application.status}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-ink-muted">
                {new Date(application.createdAt).toLocaleDateString('ru-RU')}
                {application.confirmationSource === 'user_manual' ? ' · подтверждено вручную' : ''}
              </p>
              {application.coverLetter && (
                <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{application.coverLetter}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-[15px] font-semibold">История</h2>
        <ul className="mt-2 space-y-1.5">
          {data.events.map((event) => (
            <li key={event.id} className="flex items-center justify-between gap-3 text-[12px] text-ink-muted">
              <span>{EVENT_LABEL[event.type] ?? event.type}</span>
              <span className="shrink-0 text-ink-muted/70">
                {new Date(event.createdAt).toLocaleDateString('ru-RU')}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </section>
  );
}
