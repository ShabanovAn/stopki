import type { Me } from '@stopki/shared';
import { clearSession, getAccessToken, getRefreshToken, setSession } from './token-storage';

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api/v1';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: Me;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** По умолчанию true — добавляет Bearer и обновляет сессию при 401. */
  auth?: boolean;
  headers?: Record<string, string>;
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return false;
  }

  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    clearSession();
    return false;
  }

  const data = (await response.json()) as AuthResponse;
  setSession(data.accessToken, data.refreshToken);
  return true;
}

function refreshOnce(): Promise<boolean> {
  refreshInFlight ??= refreshSession().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth !== false;

  const send = async (): Promise<Response> => {
    const isFormData = options.body instanceof FormData;
    const headers: Record<string, string> = {
      accept: 'application/json',
      ...options.headers,
    };
    if (options.body !== undefined && !isFormData) {
      headers['content-type'] = 'application/json';
    }
    if (useAuth) {
      const token = getAccessToken();
      if (token) {
        headers.authorization = `Bearer ${token}`;
      }
    }

    return fetch(`${API_BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : isFormData
            ? (options.body as FormData)
            : JSON.stringify(options.body),
    });
  };

  let response = await send();

  if (response.status === 401 && useAuth) {
    const refreshed = await refreshOnce();
    if (refreshed) {
      response = await send();
    }
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { code?: string; message?: string; details?: unknown }
      | null;
    throw new ApiError(
      response.status,
      payload?.code ?? 'HTTP_ERROR',
      payload?.message ?? `Запрос не удался (${response.status})`,
      payload?.details,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export { API_BASE };
