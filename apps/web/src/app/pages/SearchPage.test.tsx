import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchPage } from './SearchPage';

const job = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Frontend Developer',
  company: 'TechNova',
  description: 'React и TypeScript',
  salaryMin: 250000,
  salaryMax: 320000,
  salaryCurrency: 'RUB',
  isSalaryNegotiable: false,
  city: 'Москва',
  workMode: 'remote',
  employmentType: 'full_time',
  experienceLevel: 'senior',
  skills: ['React', 'TypeScript'],
  publishedAt: new Date().toISOString(),
  sourceName: 'Демо-источник',
  matchScore: 78,
  matchReasons: ['Удалённый формат'],
  isDemo: true,
};

function renderPage(initial = '/search?q=react') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initial]}>
        <Routes>
          <Route path="/search" element={<SearchPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SearchPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('ищет по запросу из URL и показывает результаты', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [job], total: 1, nextCursor: null }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderPage();

    expect(await screen.findByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText(/Найдено: 1/)).toBeInTheDocument();

    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain('/search?');
    expect(url).toContain('q=react');
    expect(url).toContain('limit=20');
  });

  it('показывает пустое состояние', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ items: [], total: 0, nextCursor: null }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );

    renderPage('/search?q=нет-такой-вакансии');

    expect(await screen.findByText('Ничего не нашлось')).toBeInTheDocument();
  });

  it('передаёт фильтры формата работы и зарплаты', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [], total: 0, nextCursor: null }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderPage('/search?q=react&workModes=remote,hybrid&salaryMin=200000&days=7');

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const url = String(fetchMock.mock.calls[0]?.[0]);
    expect(url).toContain('workModes=remote%2Chybrid');
    expect(url).toContain('salaryMin=200000');
    expect(url).toContain('days=7');
  });
});

