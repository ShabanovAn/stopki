import { beforeEach, describe, expect, it } from 'vitest';
import { clearSession, getAccessToken, getRefreshToken, setSession } from './token-storage';

describe('token-storage', () => {
  beforeEach(() => {
    localStorage.clear();
    clearSession();
  });

  it('держит access в памяти, а refresh — в localStorage', () => {
    setSession('access-1', 'refresh-1');

    expect(getAccessToken()).toBe('access-1');
    expect(getRefreshToken()).toBe('refresh-1');
    expect(localStorage.getItem('stopki.refresh')).toBe('refresh-1');
  });

  it('очищает обе части сессии', () => {
    setSession('access-1', 'refresh-1');
    clearSession();

    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it('выживает перезагрузку: refresh читается из localStorage', () => {
    localStorage.setItem('stopki.refresh', 'persisted-refresh');
    expect(getRefreshToken()).toBe('persisted-refresh');
  });
});
