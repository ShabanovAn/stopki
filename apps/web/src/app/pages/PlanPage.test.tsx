import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PlanPage } from './PlanPage';

const limits = {
  aiRequestsPerMonth: 10,
  favorites: 100,
  resumeVersions: 2,
  savedSearches: 3,
  advancedFilters: false,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/plan']}>
        <Routes>
          <Route path="/plan" element={<PlanPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockEntitlements(plan: 'free' | 'pro') {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          plan,
          planName: plan === 'pro' ? 'PRO' : 'Free',
          limits: plan === 'pro' ? { ...limits, aiRequestsPerMonth: 500 } : limits,
          usage: { aiUsed: 3, favorites: 12, resumeVersions: 1, savedSearches: 0 },
          validUntil: null,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    ),
  );
}

describe('PlanPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('показывает Free, использование и предложение PRO', async () => {
    mockEntitlements('free');
    renderPage();

    expect((await screen.findAllByText('Free')).length).toBeGreaterThan(0);
    expect(screen.getByText('3 / 10')).toBeInTheDocument();
    expect(screen.getByText('12 / 100')).toBeInTheDocument();
    expect(screen.getByText('PRO')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Оформить PRO' })).toBeDisabled();
    expect(screen.getByText(/Telegram Stars/)).toBeInTheDocument();
  });

  it('показывает активный PRO без кнопки оплаты', async () => {
    mockEntitlements('pro');
    renderPage();

    expect((await screen.findAllByText('PRO активен')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Оформить PRO' })).not.toBeInTheDocument();
    expect(screen.getByText('3 / 500')).toBeInTheDocument();
  });
});

