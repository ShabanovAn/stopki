import { useEffect, useState } from 'react';
import { Button, Icon, Sheet } from '../../shared/ui';
import { countActiveFilters, type SearchState } from './search-params';
import { useTaxonomy } from './useTaxonomy';

const MODES: Array<{ value: string; label: string }> = [
  { value: 'office', label: 'Офис' },
  { value: 'hybrid', label: 'Гибрид' },
  { value: 'remote', label: 'Удалённо' },
];

const EMPLOYMENT: Array<{ value: string; label: string }> = [
  { value: 'full_time', label: 'Полная' },
  { value: 'part_time', label: 'Частичная' },
  { value: 'contract', label: 'Контракт' },
  { value: 'internship', label: 'Стажировка' },
  { value: 'freelance', label: 'Фриланс' },
];

const EXPERIENCE: Array<{ value: string; label: string }> = [
  { value: 'intern', label: 'Стажёр' },
  { value: 'junior', label: 'Junior' },
  { value: 'middle', label: 'Middle' },
  { value: 'senior', label: 'Senior' },
  { value: 'lead', label: 'Lead' },
  { value: 'executive', label: 'Директор' },
];

const COUNTRY_OPTIONS = [
  { value: 'RU', label: 'Россия' },
  { value: 'KZ', label: 'Казахстан' },
  { value: 'BY', label: 'Беларусь' },
  { value: 'KG', label: 'Кыргызстан' },
  { value: 'UZ', label: 'Узбекистан' },
  { value: 'AM', label: 'Армения' },
];

const DAYS: Array<{ value: string; label: string }> = [
  { value: '1', label: 'День' },
  { value: '7', label: 'Неделя' },
  { value: '30', label: 'Месяц' },
  { value: '', label: 'Всё' },
];

const CURRENCIES = [
  { value: 'RUB', label: '₽' },
  { value: 'KZT', label: '₸' },
  { value: 'BYN', label: 'Br' },
  { value: 'USD', label: '$' },
  { value: 'EUR', label: '€' },
];

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted/70">
          {title}
        </h3>
        {hint && <span className="text-[11px] text-ink-muted/50">{hint}</span>}
      </div>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Chip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-10 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition-all active:scale-[0.98] ${
        active
          ? 'border-emerald/50 bg-gradient-to-r from-emerald/25 to-emerald/10 text-emerald-light shadow-[0_0_20px_rgba(16,185,129,0.12)]'
          : 'border-white/10 bg-white/[0.03] text-ink/85 hover:border-white/20 hover:bg-white/[0.06]'
      }`}
    >
      {active && <Icon name="check" size={13} />}
      {label}
    </button>
  );
}

function ChipGroup({
  title,
  hint,
  items,
  selected,
  onToggle,
}: {
  title: string;
  hint?: string;
  items: Array<{ value: string; label: string }>;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <Section title={title} hint={hint}>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            active={selected.includes(item.value)}
            onClick={() => onToggle(item.value)}
          />
        ))}
      </div>
    </Section>
  );
}

interface FilterSheetProps {
  open: boolean;
  state: SearchState;
  onClose: () => void;
  onApply: (next: SearchState) => void;
}

export function FilterSheet({ open, state, onClose, onApply }: FilterSheetProps) {
  const [draft, setDraft] = useState<SearchState>(state);
  const professions = useTaxonomy('professions', open);
  const industries = useTaxonomy('industries', open);

  useEffect(() => {
    if (open) {
      setDraft(state);
    }
  }, [open, state]);

  const selectedCount = countActiveFilters(draft);

  const reset = (): void =>
    setDraft({
      ...draft,
      city: '',
      workModes: [],
      employmentTypes: [],
      experienceLevels: [],
      salaryMin: '',
      currency: '',
      professions: [],
      industries: [],
      countries: ['RU'],
      days: '7',
    });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Фильтры"
      footer={
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="m" onClick={reset}>
            Сбросить
          </Button>
          <Button
            fullWidth
            onClick={() =>
              onApply({
                ...draft,
                countries: draft.workModes.includes('remote')
                  ? []
                  : draft.countries.length > 0
                    ? draft.countries
                    : ['RU'],
              })
            }
          >
            Показать{selectedCount > 0 ? ` · ${selectedCount}` : ''}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <Section title="Город">
          <div className="relative">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted/60"
            />
            <input
              value={draft.city}
              onChange={(event) => setDraft({ ...draft, city: event.target.value })}
              placeholder="Москва"
              className="h-12 w-full rounded-2xl border border-white/10 bg-surface-1 pl-10 pr-4 text-[14px] text-ink placeholder:text-ink-muted/50 focus:border-emerald/50 focus:outline-none"
            />
          </div>
        </Section>

        <ChipGroup
          title="Профессиональное направление"
          items={(professions.data?.items ?? []).map((item) => ({ value: item.id, label: item.nameRu }))}
          selected={draft.professions}
          onToggle={(value) =>
            setDraft({ ...draft, professions: toggle(draft.professions, value) })
          }
        />

        <ChipGroup
          title="Отрасль компании"
          items={(industries.data?.items ?? []).map((item) => ({ value: item.id, label: item.nameRu }))}
          selected={draft.industries}
          onToggle={(value) => setDraft({ ...draft, industries: toggle(draft.industries, value) })}
        />

        <ChipGroup
          title="Формат работы"
          items={MODES}
          selected={draft.workModes}
          onToggle={(value) => {
            const workModes = toggle(draft.workModes, value);
            const remote = workModes.includes('remote');
            setDraft({
              ...draft,
              workModes,
              countries: remote
                ? []
                : draft.countries.length > 0
                  ? draft.countries
                  : ['RU'],
            });
          }}
        />

        <ChipGroup
          title="Занятость"
          items={EMPLOYMENT}
          selected={draft.employmentTypes}
          onToggle={(value) =>
            setDraft({ ...draft, employmentTypes: toggle(draft.employmentTypes, value) })
          }
        />

        <ChipGroup
          title="Опыт"
          items={EXPERIENCE}
          selected={draft.experienceLevels}
          onToggle={(value) =>
            setDraft({ ...draft, experienceLevels: toggle(draft.experienceLevels, value) })
          }
        />

        <Section title="Зарплата" hint="минимум">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                value={draft.salaryMin}
                onChange={(event) =>
                  setDraft({ ...draft, salaryMin: event.target.value.replace(/\D/g, '') })
                }
                inputMode="numeric"
                placeholder="150 000"
                className="h-12 w-full rounded-2xl border border-white/10 bg-surface-1 px-4 pr-9 text-[14px] text-ink placeholder:text-ink-muted/50 focus:border-emerald/50 focus:outline-none"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-ink-muted/60">
                ₽
              </span>
            </div>
            <select
              value={draft.currency || 'RUB'}
              onChange={(event) => setDraft({ ...draft, currency: event.target.value })}
              aria-label="Валюта"
              className="h-12 w-20 rounded-2xl border border-white/10 bg-surface-1 px-3 text-[14px] text-ink focus:border-emerald/50 focus:outline-none"
            >
              {CURRENCIES.map((currency) => (
                <option key={currency.value} value={currency.value}>
                  {currency.label}
                </option>
              ))}
            </select>
          </div>
        </Section>

        {draft.workModes.includes('remote') ? (
          <Section title="Страна" hint="для удалённых">
            <p className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-[12px] leading-relaxed text-ink-muted">
              Для удалённой работы показываем вакансии из всех стран. Уберите «Удалённо», чтобы
              выбрать конкретные страны.
            </p>
          </Section>
        ) : (
          <ChipGroup
            title="Страна"
            hint="по умолчанию Россия"
            items={COUNTRY_OPTIONS}
            selected={draft.countries}
            onToggle={(value) =>
              setDraft({ ...draft, countries: toggle(draft.countries, value) })
            }
          />
        )}

        <Section title="Дата публикации">
          <div className="grid grid-cols-4 gap-1 rounded-2xl border border-white/10 bg-surface-1 p-1">
            {DAYS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => setDraft({ ...draft, days: item.value })}
                className={`h-9 rounded-xl text-[12px] font-medium transition-colors ${
                  draft.days === item.value
                    ? 'bg-emerald/20 text-emerald-light'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </Section>
      </div>
    </Sheet>
  );
}


