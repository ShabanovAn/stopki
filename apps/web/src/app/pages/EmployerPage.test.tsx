import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployerPage } from './EmployerPage';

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
      <MemoryRouter initialEntries={['/employer']}>
        <Routes>
          <Route path="/employer" element={<EmployerPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('EmployerPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('просит создать компанию, если её нет', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (String(url).includes('/employer/jobs')) {
          return Promise.resolve(jsonResponse({ items: [], total: 0 }));
        }
        return Promise.resolve(jsonResponse({ company: null }));
      }),
    );

    renderPage();

    expect(await screen.findByText('Создайте компанию')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Создать компанию' })).toBeDisabled();
  });

  it('показывает компанию и список вакансий со статусами', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (String(url).includes('/employer/jobs')) {
          return Promise.resolve(
            jsonResponse({
              total: 2,
              items: [
                {
                  id: '11111111-1111-4111-8111-111111111111',
                  title: 'Senior Frontend Developer',
                  status: 'active',
                  city: 'Москва',
                  workMode: 'remote',
                  salaryMin: 280000,
                  salaryMax: 380000,
                  salaryCurrency: 'RUB',
                  createdAt: new Date().toISOString(),
                  applicationsCount: 3,
                },
                {
                  id: '22222222-2222-4222-8222-222222222222',
                  title: 'QA Engineer',
                  status: 'pending_moderation',
                  city: null,
                  workMode: 'remote',
                  salaryMin: null,
                  salaryMax: null,
                  salaryCurrency: 'RUB',
                  createdAt: new Date().toISOString(),
                  applicationsCount: 0,
                },
              ],
            }),
          );
        }
        return Promise.resolve(
          jsonResponse({
            company: {
              id: '33333333-3333-4333-8333-333333333333',
              name: 'Стопки Технологии',
              slug: 'stopki-tehnologii',
              description: 'Продуктовая компания',
              website: null,
              verificationStatus: 'unverified',
            },
          }),
        );
      }),
    );

    renderPage();

    expect(await screen.findByText('Стопки Технологии')).toBeInTheDocument();
    expect(screen.getByText('Не проверена')).toBeInTheDocument();
    expect(screen.getByText('Senior Frontend Developer')).toBeInTheDocument();
    expect(screen.getByText('Опубликована')).toBeInTheDocument();
    expect(screen.getByText('На модерации')).toBeInTheDocument();
    expect(screen.getByText(/отклики: 3/)).toBeInTheDocument();
  });
});
