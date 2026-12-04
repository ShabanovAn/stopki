import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Me } from '@stopki/shared';
import { ApiError, apiRequest, type AuthResponse } from '../../shared/lib/api-client';
import { getTelegramInitData, initTelegramViewport } from '../../shared/lib/telegram';
import { clearSession, getRefreshToken, setSession } from '../../shared/lib/token-storage';

export type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; user: Me }
  | { status: 'error'; code: string; message: string };

export interface AuthContextValue {
  state: AuthState;
  retry: () => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_AUTH = import.meta.env.VITE_DEV_AUTH === '1';
const DEV_SECRET = import.meta.env.VITE_DEV_SECRET ?? 'local-development-secret';
const DEV_TELEGRAM_ID = Number(import.meta.env.VITE_DEV_TELEGRAM_ID ?? 123456789);

/**
 * Telegram выдаёт один и тот же initData на всё время жизни webview.
 * Кешируем промис входа, чтобы StrictMode и повторный рендер не отправили его дважды
 * (сервер считает повтор replay-атакой).
 */
const initDataLogins = new Map<string, Promise<AuthResponse>>();

function loginWithInitData(initData: string): Promise<AuthResponse> {
  const cached = initDataLogins.get(initData);
  if (cached) {
    return cached;
  }

  const promise = apiRequest<AuthResponse>('/auth/telegram', {
    method: 'POST',
    auth: false,
    body: { initData },
  }).catch((error: unknown) => {
    // Неудачную попытку не кешируем: initData мог истечь, а новый запрос даст новый auth_date.
    initDataLogins.delete(initData);
    throw error;
  });

  initDataLogins.set(initData, promise);
  return promise;
}

async function loginWithRefresh(): Promise<AuthResponse | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  try {
    return await apiRequest<AuthResponse>('/auth/refresh', {
      method: 'POST',
      auth: false,
      body: { refreshToken },
    });
  } catch {
    clearSession();
    return null;
  }
}

async function loginAsDev(): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/dev-login', {
    method: 'POST',
    auth: false,
    headers: { 'x-dev-secret': DEV_SECRET },
    body: { telegramUserId: DEV_TELEGRAM_ID, firstName: 'Разработчик' },
  });
}

async function resolveSession(): Promise<AuthState> {
  const refreshed = await loginWithRefresh();
  if (refreshed) {
    setSession(refreshed.accessToken, refreshed.refreshToken);
    return { status: 'authenticated', user: refreshed.user };
  }

  const initData = getTelegramInitData();
  if (initData) {
    try {
      const response = await loginWithInitData(initData);
      setSession(response.accessToken, response.refreshToken);
      return { status: 'authenticated', user: response.user };
    } catch (error) {
      return toState(error);
    }
  }

  if (DEV_AUTH) {
    try {
      const response = await loginAsDev();
      setSession(response.accessToken, response.refreshToken);
      return { status: 'authenticated', user: response.user };
    } catch (error) {
      return toState(error);
    }
  }

  return {
    status: 'error',
    code: 'AUTH_REQUIRED',
    message: 'Откройте приложение в Telegram — вне мессенджера вход недоступен',
  };
}

function toState(error: unknown): AuthState {
  if (error instanceof ApiError) {
    return { status: 'error', code: error.code, message: error.message };
  }
  return {
    status: 'error',
    code: 'NETWORK_ERROR',
    message: 'Не удалось связаться с сервером. Проверьте соединение и попробуйте снова',
  };
}

let bootstrapPromise: Promise<AuthState> | null = null;

function bootstrap(): Promise<AuthState> {
  bootstrapPromise ??= resolveSession().finally(() => {
    bootstrapPromise = null;
  });
  return bootstrapPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    initTelegramViewport();
  }, []);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });

    bootstrap()
      .then((next) => {
        if (!cancelled) {
          setState(next);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState(toState(error));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    clearSession();
    setAttempt((value) => value + 1);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Сессия могла уже истечь — выходим в любом случае.
    }
    clearSession();
    setState({
      status: 'error',
      code: 'AUTH_REQUIRED',
      message: 'Вы вышли из аккаунта. Откройте приложение в Telegram, чтобы войти снова',
    });
  }, []);

  const refreshUser = useCallback(async () => {
    const user = await apiRequest<Me>('/me');
    setState({ status: 'authenticated', user });
  }, []);

  return (
    <AuthContext.Provider value={{ state, retry, logout, refreshUser }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth используется вне AuthProvider');
  }
  return value;
}
