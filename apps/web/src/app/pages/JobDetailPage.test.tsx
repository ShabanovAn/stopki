import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { JobDetailPage } from './JobDetailPage';

const jobId = '11111111-1111-4111-8111-111111111111';

const detail = {
  id: jobId,
  title: 'Frontend Developer',
  company: 'TechNova',
  description: 'Разрабатываем продукты для рынка финансовых сервисов.',
  salaryMin: 250000,
  salaryMax: 320000,
  salaryCurrency: 'RUB',
  isSalaryNegotiable: false,
  city: 'Москва',
  workMode: 'remote',
  employmentType: 'full_time',
  experienceLevel: 'senior',
  skills: ['React', 'TypeScript'],
  publishedAt: '2026-12-02T10:00:00.000Z',
  sourceName: 'Демо-источник',
  matchScore: 89,
  matchReasons: ['Должность из вашего списка', 'Удалённый формат'],
  isDemo: true,
  ownerType: 'external',
  status: 'active',
  sourceUrl: 'https://example.com/jobs/demo-001',
  sourcePublishedAt: '2026-12-02T10:00:00.000Z',
  lastCheckedAt: '2026-12-04T10:00:00.000Z',
  firstSeenAt: '2026-12-02T10:00:00.000Z',
  isFavorite: false,
  favoriteNote: null,
  application: null,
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
      <MemoryRouter initialEntries={[`/jobs/${jobId}`]}>
        <Routes>
          <Route path="/jobs/:id" element={<JobDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('JobDetailPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('показывает вакансию, источник и причины совпадения', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST' && String(url).includes('/view')) {
          return Promise.resolve(jsonResponse({ ok: true }));
        }
        return Promise.resolve(jsonResponse(detail));
      }),
    );

    renderPage();

    expect(await screen.findByText('Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('250 000 – 320 000 ₽')).toBeInTheDocument();
    expect(screen.getByText('89%')).toBeInTheDocument();
    expect(screen.getAllByText('Демо-источник').length).toBeGreaterThan(0);
    expect(screen.getByText('Почему подходит')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Перейти к отклику' })).toBeInTheDocument();
  });

  it('внешняя вакансия: отклик открывает первоисточник', async () => {
    const openSpy = vi.fn();
    vi.stubGlobal('open', openSpy);

    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && String(url).includes('/apply')) {
        return Promise.resolve(
          jsonResponse({
            application: {
              id: '22222222-2222-4222-8222-222222222222',
              channel: 'external_redirect',
              status: 'redirected',
              createdAt: new Date().toISOString(),
              confirmedAt: null,
              confirmationSource: null,
            },
            redirectUrl: 'https://example.com/jobs/demo-001',
          }),
        );
      }
      if (init?.method === 'POST') {
        return Promise.resolve(jsonResponse({ ok: true }));
      }
      return Promise.resolve(jsonResponse(detail));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();
    await screen.findByText('Frontend Developer');

    fireEvent.click(screen.getByRole('button', { name: 'Перейти к отклику' }));

    await waitFor(() => {
      const applied = fetchMock.mock.calls.some(
        ([url, init]) => init?.method === 'POST' && String(url).includes('/apply'),
      );
      expect(applied).toBe(true);
      expect(openSpy).toHaveBeenCalledWith(
        'https://example.com/jobs/demo-001',
        '_blank',
        'noopener,noreferrer',
      );
    });
  });

  it('внутренняя вакансия: кнопка «Откликнуться» отправляет отклик', async () => {
    const internalDetail = { ...detail, ownerType: 'platform', sourceUrl: null };
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && String(url).includes('/apply')) {
        return Promise.resolve(
          jsonResponse({
            application: {
              id: '33333333-3333-4333-8333-333333333333',
              channel: 'internal',
              status: 'sent',
              createdAt: new Date().toISOString(),
              confirmedAt: new Date().toISOString(),
              confirmationSource: 'platform',
            },
            redirectUrl: null,
          }),
        );
      }
      if (init?.method === 'POST') {
        return Promise.resolve(jsonResponse({ ok: true }));
      }
      return Promise.resolve(jsonResponse(internalDetail));
    });
    vi.stubGlobal('fetch', fetchMock);

    renderPage();
    await screen.findByText('Frontend Developer');

    fireEvent.click(screen.getByRole('button', { name: 'Откликнуться' }));

    expect(await screen.findByText('Перед откликом')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Отправить отклик' }));

    await waitFor(() => {
      const applied = fetchMock.mock.calls.some(
        ([url, init]) => init?.method === 'POST' && String(url).includes('/apply'),
      );
      expect(applied).toBe(true);
    });
  });

  it('закрытая вакансия не предлагает откликнуться', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ ...detail, status: 'closed' })),
    );

    renderPage();

    expect(await screen.findByText('Вакансия закрыта или снята источником')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Вакансия закрыта' })).toBeDisabled();
  });
});
