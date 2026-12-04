import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { clearSession } from '../shared/lib/token-storage';

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    clearSession();
    vi.unstubAllGlobals();
  });

  it('вне Telegram показывает экран входа, а не ленту', async () => {
    render(<App />);

    expect(
      await screen.findByText(/Откройте приложение в Telegram/i),
    ).toBeInTheDocument();
    expect(screen.getByText('Стопки')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Основная навигация' })).not.toBeInTheDocument();
  });

  it('не ходит в сеть, если нет ни сессии, ни initData', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await screen.findByText(/Откройте приложение в Telegram/i);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
