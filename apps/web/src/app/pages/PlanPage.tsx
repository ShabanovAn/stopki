import { Badge, Button, Card, ErrorState, Icon, SkeletonCard } from '../../shared/ui';
import { useEntitlements } from '../../features/plan/useEntitlements';

const PRO_FEATURES = [
  'AI-запросы: 500 в месяц вместо 10',
  'Расширенные фильтры поиска',
  'До 50 сохранённых поисков',
  'Больше версий резюме и истории',
  'Приоритетная поддержка',
];

function UsageRow({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <div>
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-ink-muted">{label}</span>
        <span className="text-ink">
          {used.toLocaleString('ru-RU')} / {limit.toLocaleString('ru-RU')}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-emerald"
          style={{ width: `${percent}%` }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

export function PlanPage() {
  const entitlements = useEntitlements();

  if (entitlements.isPending) {
    return <SkeletonCard />;
  }

  if (entitlements.isError || !entitlements.data) {
    return <ErrorState onRetry={() => void entitlements.refetch()} />;
  }

  const data = entitlements.data;
  const isPro = data.plan === 'pro';

  return (
    <section className="flex flex-1 flex-col pt-1 pb-8">
      <div className="flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        <Icon name="sparkles" size={13} />
        Тариф и лимиты
      </div>

      <Card className="mt-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[18px] font-semibold">{data.planName}</p>
            <p className="mt-1 text-[12px] text-ink-muted">Текущий тариф</p>
          </div>
          <Badge tone={isPro ? 'gold' : 'neutral'}>{isPro ? 'PRO активен' : 'Free'}</Badge>
        </div>

        {data.validUntil && (
          <p className="mt-2 text-[12px] text-gold">
            Действует до {new Date(data.validUntil).toLocaleDateString('ru-RU')}
          </p>
        )}

        <div className="mt-4 space-y-3">
          <UsageRow
            label="AI-запросы в этом месяце"
            used={data.usage.aiUsed}
            limit={data.limits.aiRequestsPerMonth}
          />
          <UsageRow label="Избранное" used={data.usage.favorites} limit={data.limits.favorites} />
          <UsageRow
            label="Версии резюме"
            used={data.usage.resumeVersions}
            limit={data.limits.resumeVersions}
          />
          <UsageRow
            label="Сохранённые поиски"
            used={data.usage.savedSearches}
            limit={data.limits.savedSearches}
          />
        </div>
      </Card>

      {!isPro && (
        <Card className="mt-4 border-gold/25 p-5">
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-semibold text-gold">PRO</span>
            <Badge tone="gold">больше возможностей</Badge>
          </div>
          <ul className="mt-3 space-y-2">
            {PRO_FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-2 text-[13px] text-ink-muted">
                <Icon name="check" size={14} className="mt-0.5 shrink-0 text-emerald-light" />
                {feature}
              </li>
            ))}
          </ul>

          <Button className="mt-4" fullWidth disabled>
            Оформить PRO
          </Button>
          <p className="mt-2 text-center text-[11px] leading-snug text-ink-muted/80">
            Оплата появится после проверки правил Telegram для цифровых товаров (Telegram Stars).
            До этого PRO можно получить по запросу у команды.
          </p>
        </Card>
      )}

      {isPro && (
        <Card className="mt-4 border-gold/25 p-5">
          <p className="text-[15px] font-semibold text-gold">PRO активен</p>
          <p className="mt-1 text-[12px] leading-snug text-ink-muted">
            Лимиты увеличены. Продление появится вместе с платежами в Telegram.
          </p>
        </Card>
      )}
    </section>
  );
}
