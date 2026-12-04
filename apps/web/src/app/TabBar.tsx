import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '../shared/ui/Icon';

interface TabItem {
  to: string;
  label: string;
  icon: IconName;
}

const tabs: TabItem[] = [
  { to: '/', label: 'Стопка', icon: 'stack' },
  { to: '/search', label: 'Поиск', icon: 'search' },
  { to: '/favorites', label: 'Избранное', icon: 'heart' },
  { to: '/applications', label: 'Отклики', icon: 'inbox' },
  { to: '/profile', label: 'Профиль', icon: 'user' },
];

export function TabBar() {
  return (
    <nav
      aria-label="Основная навигация"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-[480px] border-t border-white/5 bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
    >
      <ul className="flex items-stretch justify-between px-2 py-1.5">
        {tabs.map((tab) => (
          <li key={tab.to} className="flex-1">
            <NavLink
              to={tab.to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                [
                  'flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[10px] transition-colors',
                  isActive ? 'text-emerald-light' : 'text-ink-muted hover:text-ink',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    name={tab.icon}
                    size={22}
                    filled={isActive && (tab.icon === 'heart' || tab.icon === 'stack')}
                  />
                  <span>{tab.label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
