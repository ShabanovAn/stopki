import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import type { ApplicationsResponse } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';
import { FeatureError, FeatureSkeleton } from '../../features/feed/FeedState';
import { Icon } from '../../shared/ui/Icon';

const STATUS_LABEL: Record<string, string> = {
  draft: 'Черновик',
  redirected: 'Переход на источник',
  sent: 'Отправлен',
  responded: 'Есть ответ',
  closed: 'Закрыт',
  cancelled: 'Отменён',
};

const STATUS_STYLE: Record<string, string> = {
  sent: 'border-emerald/40 bg-emerald/10 text-emerald-light',
  responded: 'border-emerald/40 bg-emerald/10 text-emerald-light',
  redirected: 'border-gold/40 bg-gold/10 text-gold',
  draft: 'border-white/10 text-ink-muted',
  closed: 'border-white/10 text-ink-muted',
  cancelled: 'border-white/10 text-ink-muted',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function ApplicationsPage() {
  const query = useQuery({
    queryKey: ['applications'],
    queryFn: () => apiRequest<ApplicationsResponse>('/applications'),
    staleTime: 30_000,
  });

  const items = query.data?.items ?? [];

  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        <Icon name="inbox" size={13} />
        Отклики · {query.data?.total ?? 0}
      </div>

      {query.isPending && <FeatureSkeleton />}

      {query.isError && <FeatureError onRetry={() => void query.refetch()} />}

      {!query.isPending && !query.isError && items.length === 0 && (
        <div className="rounded-[20px] border border-dashed border-emerald/25 bg-surface-1 p-6 text-center">
          <p className="text-sm font-medium">Откликов пока нет</p>
          <p className="mt-1 text-[12px] leading-snug text-ink-muted">
            Здесь появятся ваши отклики и их статусы — внутренние и переходы на первоисточник
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-bg"
          >
            Перейти в стопку
          </Link>
        </div>
      )}

      <div className="space-y-2.5">
        {items.map((item) => (
          <Link
            key={item.id}
            to={`/jobs/${item.jobId}`}
            className="block rounded-2xl border border-white/10 bg-surface-1 px-4 py-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] text-ink-muted">{item.company}</p>
                <p className="truncate text-[15px] font-medium">{item.jobTitle}</p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] ${
                  STATUS_STYLE[item.status] ?? 'border-white/10 text-ink-muted'
                }`}
              >
                {STATUS_LABEL[item.status] ?? item.status}
              </span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>
                {item.channel === 'internal' ? 'Отклик внутри платформы' : 'Отклик на сайте источника'}
                {' · '}
                {formatDate(item.createdAt)}
              </span>
              {item.confirmationSource === 'user_manual' && <span className="text-gold">подтверждено вручную</span>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
