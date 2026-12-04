import { useMemo, useState } from 'react';
import { currencies, type Currency, type OnboardingInput, type WorkMode } from '@stopki/shared';
import { useSaveOnboarding } from '../../features/onboarding/useOnboarding';
import { ApiError } from '../../shared/lib/api-client';
import { Icon } from '../../shared/ui/Icon';

const TITLE_SUGGESTIONS = [
  'Frontend Developer',
  'Backend Developer',
  'Product Designer',
  'QA Engineer',
  'Data Analyst',
  'Product Manager',
  'Маркетолог',
  'Менеджер по продажам',
];

const MODE_OPTIONS: Array<{ value: WorkMode; label: string; hint: string }> = [
  { value: 'office', label: 'Офис', hint: 'Работа в команде' },
  { value: 'hybrid', label: 'Гибрид', hint: '2–3 дня в офисе' },
  { value: 'remote', label: 'Удалённо', hint: 'Из любой точки' },
];

const CURRENCY_LABELS: Record<Currency, string> = {
  RUB: '₽ Рубль',
  KZT: '₸ Тенге',
  BYN: 'Br Белорусский рубль',
  UZS: 'soʻm Сум',
  USD: '$ Доллар',
  EUR: '€ Евро',
};

function formatSalary(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function OnboardingPage({ onDone }: { onDone: () => Promise<void> }) {
  const save = useSaveOnboarding();

  const [step, setStep] = useState(0);
  const [titles, setTitles] = useState<string[]>([]);
  const [customTitle, setCustomTitle] = useState('');
  const [workModes, setWorkModes] = useState<WorkMode[]>(['remote']);
  const [city, setCity] = useState('');
  const [salary, setSalary] = useState('');
  const [currency, setCurrency] = useState<Currency>('RUB');

  const canGoNext = step === 0 ? titles.length > 0 : step === 1 ? workModes.length > 0 : true;

  const errorMessage = useMemo(() => {
    if (!save.error) {
      return null;
    }
    return save.error instanceof ApiError ? save.error.message : 'Не удалось сохранить предпочтения';
  }, [save.error]);

  const toggleTitle = (title: string): void => {
    setTitles((current) =>
      current.includes(title) ? current.filter((item) => item !== title) : [...current, title].slice(0, 10),
    );
  };

  const addCustomTitle = (): void => {
    const value = customTitle.trim();
    if (value.length < 2 || titles.includes(value) || titles.length >= 10) {
      return;
    }
    setTitles((current) => [...current, value]);
    setCustomTitle('');
  };

  const toggleMode = (mode: WorkMode): void => {
    setWorkModes((current) =>
      current.includes(mode) ? current.filter((item) => item !== mode) : [...current, mode],
    );
  };

  const submit = (): void => {
    const payload: OnboardingInput = {
      titles,
      workModes,
      skills: [],
      city: city.trim() || undefined,
      salaryMin: salary ? Number(salary.replace(/\D/g, '')) : undefined,
      salaryCurrency: currency,
    };

    save.mutate(payload, {
      onSuccess: async () => {
        await onDone();
      },
    });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col bg-bg px-5 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-[calc(env(safe-area-inset-top)+16px)]">
      <header className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-emerald/30 bg-emerald/10 text-emerald-light">
          <Icon name="stack" size={20} />
        </span>
        <div className="leading-tight">
          <div className="text-[15px] font-semibold">Настроим подборку</div>
          <div className="text-[11px] text-ink-muted">Шаг {step + 1} из 3</div>
        </div>
      </header>

      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <span
            key={index}
            className={`h-1 flex-1 rounded-full ${index <= step ? 'bg-emerald' : 'bg-white/10'}`}
          />
        ))}
      </div>

      <div className="mt-8 flex-1">
        {step === 0 && (
          <section>
            <h1 className="text-2xl font-semibold leading-tight">Кем хотите работать?</h1>
            <p className="mt-2 text-sm text-ink-muted">Выберите до 10 должностей — по ним соберём первую ленту.</p>

            <div className="mt-5 flex flex-wrap gap-2">
              {TITLE_SUGGESTIONS.map((title) => {
                const active = titles.includes(title);
                return (
                  <button
                    key={title}
                    type="button"
                    onClick={() => toggleTitle(title)}
                    aria-pressed={active}
                    className={`rounded-full border px-3.5 py-2 text-[13px] transition-colors ${
                      active
                        ? 'border-emerald/60 bg-emerald/15 text-emerald-light'
                        : 'border-white/10 bg-surface-1 text-ink'
                    }`}
                  >
                    {title}
                  </button>
                );
              })}
            </div>

            {titles.filter((title) => !TITLE_SUGGESTIONS.includes(title)).length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {titles
                  .filter((title) => !TITLE_SUGGESTIONS.includes(title))
                  .map((title) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => toggleTitle(title)}
                      className="flex items-center gap-1.5 rounded-full border border-emerald/60 bg-emerald/15 px-3 py-1.5 text-[13px] text-emerald-light"
                    >
                      {title}
                      <Icon name="x" size={12} />
                    </button>
                  ))}
              </div>
            )}

            <div className="mt-5 flex gap-2">
              <input
                value={customTitle}
                onChange={(event) => setCustomTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addCustomTitle();
                  }
                }}
                placeholder="Своя должность"
                maxLength={80}
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomTitle}
                disabled={customTitle.trim().length < 2}
                className="rounded-xl border border-emerald/40 bg-emerald/10 px-4 text-sm text-emerald-light disabled:opacity-40"
              >
                Добавить
              </button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section>
            <h1 className="text-2xl font-semibold leading-tight">Где и в каком формате?</h1>
            <p className="mt-2 text-sm text-ink-muted">Можно выбрать несколько вариантов.</p>

            <div className="mt-5 space-y-2">
              {MODE_OPTIONS.map((option) => {
                const active = workModes.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => toggleMode(option.value)}
                    aria-pressed={active}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left transition-colors ${
                      active
                        ? 'border-emerald/60 bg-emerald/10'
                        : 'border-white/10 bg-surface-1'
                    }`}
                  >
                    <span>
                      <span className="block text-[15px] font-medium">{option.label}</span>
                      <span className="block text-[12px] text-ink-muted">{option.hint}</span>
                    </span>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                        active ? 'border-emerald bg-emerald text-bg' : 'border-white/25'
                      }`}
                    >
                      {active && <Icon name="check" size={12} />}
                    </span>
                  </button>
                );
              })}
            </div>

            <label className="mt-5 block">
              <span className="text-[12px] text-ink-muted">Город</span>
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                placeholder="Москва"
                maxLength={100}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
              />
            </label>
          </section>
        )}

        {step === 2 && (
          <section>
            <h1 className="text-2xl font-semibold leading-tight">Сколько хотите зарабатывать?</h1>
            <p className="mt-2 text-sm text-ink-muted">
              Укажем вакансии с зарплатой не ниже этой суммы. Можно пропустить.
            </p>

            <label className="mt-6 block">
              <span className="text-[12px] text-ink-muted">Ожидание, в месяц</span>
              <div className="mt-1.5 flex gap-2">
                <input
                  value={formatSalary(salary)}
                  onChange={(event) => setSalary(event.target.value.replace(/\D/g, ''))}
                  inputMode="numeric"
                  placeholder="150 000"
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-lg font-semibold text-emerald-light placeholder:text-ink-muted/50 focus:border-emerald/50 focus:outline-none"
                />
                <select
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value as Currency)}
                  className="rounded-xl border border-white/10 bg-surface-1 px-3 text-sm text-ink focus:border-emerald/50 focus:outline-none"
                >
                  {currencies.map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </section>
        )}

        {errorMessage && (
          <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-[13px] text-danger">
            {errorMessage}
          </p>
        )}
      </div>

      <footer className="mt-6 flex items-center gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => setStep((value) => value - 1)}
            className="rounded-xl border border-white/10 px-4 py-3 text-sm text-ink-muted"
          >
            Назад
          </button>
        )}
        <button
          type="button"
          disabled={!canGoNext || save.isPending}
          onClick={() => (step < 2 ? setStep((value) => value + 1) : submit())}
          className="flex-1 rounded-xl bg-emerald px-5 py-3.5 text-sm font-semibold text-bg transition-transform active:scale-[0.99] disabled:opacity-40"
        >
          {save.isPending ? 'Сохраняем…' : step < 2 ? 'Далее' : 'Показать подборку'}
        </button>
      </footer>
    </div>
  );
}


