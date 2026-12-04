import { Link } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthProvider';
import { Button, Icon } from '../../shared/ui';

const ROLE_LABEL: Record<string, string> = {
  job_seeker: 'Соискатель',
  employer: 'Работодатель',
  moderator: 'Модератор',
  admin: 'Администратор',
  sysadmin: 'Системный администратор',
};

export function ProfilePage() {
  const { state, logout } = useAuth();
  const user = state.status === 'authenticated' ? state.user : null;

  return (
    <section className="flex flex-1 flex-col pt-1">
      <div className="rounded-[20px] border border-emerald/15 bg-surface-2 p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald/10 text-[18px] font-semibold text-emerald-light">
            {user?.firstName?.charAt(0).toUpperCase() ?? '?'}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-semibold">
              {[user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Пользователь'}
            </p>
            <p className="truncate text-[12px] text-ink-muted">
              {user?.username ? `@${user.username}` : 'Telegram-аккаунт'}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(user?.roles ?? []).map((role) => (
            <span key={role} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-ink-muted">
              {ROLE_LABEL[role] ?? role}
            </span>
          ))}
          <span className="rounded-full border border-gold/30 bg-gold/5 px-2.5 py-1 text-[11px] text-gold">
            {user?.plan === 'pro' ? 'PRO' : 'Free'}
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <Link
          to="/plan"
          className="flex items-center justify-between rounded-2xl border border-gold/25 bg-gold/5 px-4 py-3.5"
        >
          <span className="text-[14px] text-gold">Тариф и лимиты</span>
          <Icon name="chevron-right" size={16} className="text-gold" />
        </Link>
        <Link
          to="/ai"
          className="flex items-center justify-between rounded-2xl border border-gold/25 bg-gold/5 px-4 py-3.5"
        >
          <span className="text-[14px] text-gold">AI-помощник</span>
          <Icon name="sparkles" size={16} className="text-gold" />
        </Link>
        <Link
          to="/employer"
          className="flex items-center justify-between rounded-2xl border border-white/10 bg-surface-1 px-4 py-3.5"
        >
          <span className="text-[14px]">Кабинет работодателя</span>
          <Icon name="chevron-right" size={16} className="text-ink-muted" />
        </Link>
        <Link
          to="/favorites"
          className="flex items-center justify-between rounded-2xl border border-white/10 bg-surface-1 px-4 py-3.5"
        >
          <span className="text-[14px]">Избранное и заметки</span>
          <Icon name="chevron-right" size={16} className="text-ink-muted" />
        </Link>
        <Link
          to="/applications"
          className="flex items-center justify-between rounded-2xl border border-white/10 bg-surface-1 px-4 py-3.5"
        >
          <span className="text-[14px]">Мои отклики</span>
          <Icon name="chevron-right" size={16} className="text-ink-muted" />
        </Link>
      </div>

      <Button variant="ghost" className="mt-6" onClick={() => void logout()}>
        Выйти
      </Button>
    </section>
  );
}
