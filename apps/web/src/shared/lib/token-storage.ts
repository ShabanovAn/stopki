const ACCESS_KEY = 'stopki.access';
const REFRESH_KEY = 'stopki.refresh';

/**
 * Access-токен живёт 15 минут: держим его в памяти и не пишем на диск.
 * Refresh-токен хранится в localStorage, чтобы сессия переживала перезапуск webview.
 * TODO(S6): перенести refresh в Telegram CloudStorage, когда появится синхронизация устройств.
 */
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setSession(access: string, refresh: string): void {
  accessToken = access;
  try {
    localStorage.setItem(REFRESH_KEY, refresh);
  } catch {
    // Приватный режим: сессия проживёт до перезагрузки.
  }
}

export function clearSession(): void {
  accessToken = null;
  try {
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(ACCESS_KEY);
  } catch {
    // ignore
  }
}
