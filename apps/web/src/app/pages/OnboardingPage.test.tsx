import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OnboardingPage } from './OnboardingPage';

function renderPage(onDone: () => Promise<void> = vi.fn().mockResolvedValue(undefined)) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  render(
    <QueryClientProvider client={client}>
      <OnboardingPage onDone={onDone} />
    </QueryClientProvider>,
  );

  return onDone;
}

describe('OnboardingPage', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('начинает с выбора должностей и не пускает дальше без выбора', () => {
    renderPage();

    expect(screen.getByText('Кем хотите работать?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Далее' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Frontend Developer' }));

    expect(screen.getByRole('button', { name: 'Далее' })).toBeEnabled();
  });

  it('проходит три шага и сохраняет предпочтения', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          completed: true,
          preferences: {
            titles: ['Frontend Developer'],
            skills: [],
            city: null,
            countryCode: null,
            workModes: ['remote'],
            salaryMin: null,
            salaryMax: null,
            salaryCurrency: 'RUB',
            experienceYears: null,
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const onDone = renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Frontend Developer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }));

    expect(screen.getByText('Где и в каком формате?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Далее' }));

    expect(screen.getByText('Сколько хотите зарабатывать?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Показать подборку' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/me/onboarding');
    expect(init.method).toBe('PUT');
    const body = JSON.parse(String(init.body)) as { titles: string[]; workModes: string[] };
    expect(body.titles).toEqual(['Frontend Developer']);
    expect(body.workModes).toEqual(['remote']);
  });

  it('добавляет свою должность по Enter', () => {
    renderPage();

    const input = screen.getByPlaceholderText('Своя должность');
    fireEvent.change(input, { target: { value: 'Инженер данных' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getByRole('button', { name: /Инженер данных/ })).toBeInTheDocument();
  });
});
