import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiPage } from './AiPage';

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
      <MemoryRouter initialEntries={['/ai']}>
        <Routes>
          <Route path="/ai" element={<AiPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AiPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('предлагает создать резюме и показывает лимит AI', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (String(url).includes('/ai/usage')) {
          return Promise.resolve(jsonResponse({ used: 2, limit: 10, plan: 'free' }));
        }
        if (String(url).includes('/favorites')) {
          return Promise.resolve(jsonResponse({ items: [], total: 0, nextCursor: null }));
        }
        return Promise.resolve(jsonResponse({ items: [] }));
      }),
    );

    renderPage();

    expect(await screen.findByText('Добавьте резюме')).toBeInTheDocument();
    expect(screen.getByText('2/10 запросов')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сохранить резюме' })).toBeDisabled();
  });

  it('показывает резюме и предупреждение об отсутствии вакансий', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (String(url).includes('/ai/usage')) {
          return Promise.resolve(jsonResponse({ used: 0, limit: 10, plan: 'free' }));
        }
        if (String(url).includes('/favorites')) {
          return Promise.resolve(jsonResponse({ items: [], total: 0, nextCursor: null }));
        }
        return Promise.resolve(
          jsonResponse({
            items: [
              {
                id: '11111111-1111-4111-8111-111111111111',
                title: 'Основное резюме',
                isPrimary: true,
                versionsCount: 1,
                latest: {
                  id: '22222222-2222-4222-8222-222222222222',
                  versionNo: 1,
                  text: 'Опыт 5 лет, React, TypeScript',
                  origin: 'user',
                  createdAt: new Date().toISOString(),
                },
              },
            ],
          }),
        );
      }),
    );

    renderPage();

    expect(await screen.findByText('Основное резюме')).toBeInTheDocument();
    expect(screen.getByText('1 версия')).toBeInTheDocument();
    expect(await screen.findByText(/Сохраните вакансию в избранное/)).toBeInTheDocument();
  });
});

