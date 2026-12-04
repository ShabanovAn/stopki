import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsPage } from './ApplicationsPage';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/applications']}>
        <Routes>
          <Route path="/applications" element={<ApplicationsPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ApplicationsPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('показывает отклики и их статусы', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          total: 2,
          items: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              jobId: '22222222-2222-4222-8222-222222222222',
              jobTitle: 'Frontend Developer',
              company: 'TechNova',
              channel: 'external_redirect',
              status: 'redirected',
              createdAt: new Date().toISOString(),
              confirmedAt: null,
              confirmationSource: null,
              coverLetter: null,
            },
            {
              id: '33333333-3333-4333-8333-333333333333',
              jobId: '44444444-4444-4444-8444-444444444444',
              jobTitle: 'Product Designer',
              company: 'Financial Flow',
              channel: 'internal',
              status: 'sent',
              createdAt: new Date().toISOString(),
              confirmedAt: new Date().toISOString(),
              confirmationSource: 'platform',
              coverLetter: null,
            },
          ],
        }),
      ),
    );

    renderPage();

    expect(await screen.findByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('Product Designer')).toBeInTheDocument();
    expect(screen.getByText('Переход на источник')).toBeInTheDocument();
    expect(screen.getByText('Отправлен')).toBeInTheDocument();
    expect(screen.getByText('Отклики · 2')).toBeInTheDocument();
  });

  it('показывает пустое состояние', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ total: 0, items: [] })));

    renderPage();

    expect(await screen.findByText('Откликов пока нет')).toBeInTheDocument();
  });
});
