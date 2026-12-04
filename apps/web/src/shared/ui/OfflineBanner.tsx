import { useEffect, useState } from 'react';
import { Icon } from './Icon';

export function OfflineBanner() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const goOnline = (): void => setOnline(true);
    const goOffline = (): void => setOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  if (online) {
    return null;
  }

  return (
    <div
      role="status"
      className="relative z-10 mx-4 mb-2 flex items-center gap-2 rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-[12px] text-gold"
    >
      <Icon name="wifi-off" size={14} />
      Нет соединения — показываем сохранённые данные
    </div>
  );
}
