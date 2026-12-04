import { JobCard } from '../../features/feed/JobCard';
import { useFeed } from '../../features/feed/useFeed';
import { Icon } from '../../shared/ui/Icon';

function FeedSkeleton() {
  return (
    <div className="space-y-3">
      {[0, 1, 2].map((index) => (
        <div key={index} className="rounded-[20px] border border-white/5 bg-surface-1 p-5">
          <div className="flex items-center gap-2.5">
            <div className="skeleton h-10 w-10 rounded-xl" />
            <div className="space-y-1.5">
              <div className="skeleton h-3 w-28 rounded-full" />
              <div className="skeleton h-2.5 w-20 rounded-full" />
            </div>
          </div>
          <div className="skeleton mt-4 h-5 w-3/4 rounded-lg" />
          <div className="skeleton mt-2 h-4 w-40 rounded-lg" />
          <div className="skeleton mt-4 h-3 w-full rounded-full" />
          <div className="skeleton mt-2 h-3 w-2/3 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function pluralizeVacancies(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return 'вакансия';
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return 'вакансии';
  }
  return 'вакансий';
}

export function FeedPage() {
  const { data, isPending, isError, refetch } = useFeed(20);

  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="mb-3 flex items-center gap-1.5 self-start rounded-full border border-gold/25 bg-gold/5 px-3 py-1.5 text-[12px] text-gold/90">
        <Icon name="sparkles" size={13} />
        {data
          ? `${data.total} ${pluralizeVacancies(data.total)} по вашим интересам`
          : 'Персональная подборка'}
      </div>

      {isPending && <FeedSkeleton />}

      {isError && (
        <div className="rounded-[20px] border border-danger/20 bg-danger/5 p-6 text-center">
          <p className="text-sm font-medium">Не удалось загрузить подборку</p>
          <p className="mt-1 text-[12px] text-ink-muted">Проверьте соединение и попробуйте снова</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 rounded-xl bg-emerald px-5 py-2.5 text-sm font-semibold text-bg"
          >
            Повторить
          </button>
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className="rounded-[20px] border border-dashed border-emerald/25 bg-surface-1 p-6 text-center">
          <p className="text-sm font-medium">Пока нет подходящих вакансий</p>
          <p className="mt-1 text-[12px] leading-snug text-ink-muted">
            Расширьте предпочтения: добавьте должности или форматы работы
          </p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="space-y-3.5">
          {data.items.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      )}
    </section>
  );
}
