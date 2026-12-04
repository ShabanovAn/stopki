import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './api-client';
import { clearSession, getRefreshToken, setSession } from './token-storage';

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const me = {
  id: 'user-1',
  telegramUserId: 123,
  firstName: 'Алексей',
  lastName: null,
  username: 'alex',
  languageCode: 'ru',
  roles: ['job_seeker'],
  onboardingCompleted: false,
  plan: 'free',
};

describe('apiRequest', () => {
  beforeEach(() => {
    clearSession();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('после 401 обновляет сессию и повторяет запрос с новым токеном', async () => {
    setSession('old-access', 'refresh-1');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ code: 'AUTH_INVALID_TOKEN', message: 'истёк' }, 401))
      .mockResolvedValueOnce(
        json({ accessToken: 'new-access', refreshToken: 'refresh-2', expiresIn: 900, user: me }),
      )
      .mockResolvedValueOnce(json({ ok: true }));

    vi.stubGlobal('fetch', fetchMock);

    const result = await apiRequest<{ ok: boolean }>('/me');

    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const retryInit = fetchMock.mock.calls[2]?.[1] as RequestInit;
    expect((retryInit.headers as Record<string, string>).authorization).toBe('Bearer new-access');
    expect(getRefreshToken()).toBe('refresh-2');
  });

  it('если refresh не удался — очищает сессию и пробрасывает 401', async () => {
    setSession('old-access', 'refresh-broken');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json({ code: 'AUTH_INVALID_TOKEN' }, 401))
      .mockResolvedValueOnce(json({ code: 'AUTH_REFRESH_REUSED' }, 401));

    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/me')).rejects.toMatchObject({ status: 401 });
    expect(getRefreshToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('не пытается обновлять сессию при auth:false', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({ code: 'AUTH_REPLAY' }, 401));
    vi.stubGlobal('fetch', fetchMock);

    const error = await apiRequest('/auth/telegram', { method: 'POST', auth: false, body: {} }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('AUTH_REPLAY');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('передаёт детали валидации', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      json(
        {
          code: 'VALIDATION_ERROR',
          message: 'Некорректный запрос',
          details: [{ path: 'initData', message: 'слишком короткий' }],
        },
        400,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const error = (await apiRequest('/auth/telegram', { method: 'POST', auth: false, body: {} }).catch(
      (caught: unknown) => caught,
    )) as ApiError;

    expect(error.status).toBe(400);
    expect(error.details).toEqual([{ path: 'initData', message: 'слишком короткий' }]);
  });
});
