import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FavoritesPage } from './FavoritesPage';

const item = {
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
  note: null as string | null,
  savedAt: new Date().toISOString(),
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/favorites']}>
        <Routes>
          <Route path="/favorites" element={<FavoritesPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('FavoritesPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('показывает сохранённую вакансию и пустую заметку', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ items: [item], total: 1, nextCursor: null })),
    );

    renderPage();

    expect(await screen.findByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('Заметка о вакансии')).toBeInTheDocument();
    expect(screen.getByText('Избранное · 1')).toBeInTheDocument();
  });

  it('сохраняет заметку через PATCH', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        return Promise.resolve(jsonResponse({ jobId: item.id, note: 'Уточнить вилку' }));
      }
      return Promise.resolve(jsonResponse({ items: [item], total: 1, nextCursor: null }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();
    await screen.findByText('Frontend Developer');

    fireEvent.click(screen.getByRole('button', { name: 'Добавить' }));
    fireEvent.change(screen.getByPlaceholderText(/Например/), {
      target: { value: 'Уточнить вилку' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
      expect(call).toBeTruthy();
      expect(JSON.parse(String(call?.[1]?.body))).toEqual({ note: 'Уточнить вилку' });
    });
  });

  it('удаляет вакансию и возвращает её по кнопке «Вернуть»', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'DELETE' || init?.method === 'POST') {
        return Promise.resolve(jsonResponse({ ok: true }));
      }
      return Promise.resolve(jsonResponse({ items: [item], total: 1, nextCursor: null }));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();
    await screen.findByText('Frontend Developer');

    fireEvent.click(screen.getByRole('button', { name: 'Удалить из избранного' }));
    expect(await screen.findByText('Удалено из избранного')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Вернуть' }));

    await waitFor(() => {
      const methods = fetchMock.mock.calls.map(([, init]) => init?.method);
      expect(methods).toContain('DELETE');
      expect(methods).toContain('POST');
    });
  });
});

