import { useEffect, useState } from 'react';
import { Button, Field, Sheet, TextInput } from '../../shared/ui';
import type { SearchState } from './search-params';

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

const DAYS: Array<{ value: string; label: string }> = [
  { value: '7', label: 'За неделю' },
  { value: '30', label: 'За месяц' },
  { value: '', label: 'За всё время' },
];

function toggle(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function Chip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3.5 py-2 text-[13px] transition-colors ${
        active ? 'border-emerald/60 bg-emerald/15 text-emerald-light' : 'border-white/10 bg-surface-1'
      }`}
    >
      {label}
    </button>
  );
}

function ChipGroup({
  title,
  items,
  selected,
  onToggle,
}: {
  title: string;
  items: Array<{ value: string; label: string }>;
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <div>
      <p className="text-[12px] text-ink-muted">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            active={selected.includes(item.value)}
            onClick={() => onToggle(item.value)}
          />
        ))}
      </div>
    </div>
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

  useEffect(() => {
    if (open) {
      setDraft(state);
    }
  }, [open, state]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Фильтры"
      footer={
        <div className="flex gap-3">
          <Button
            variant="ghost"
            size="m"
            onClick={() =>
              setDraft({
                ...draft,
                city: '',
                workModes: [],
                employmentTypes: [],
                experienceLevels: [],
                salaryMin: '',
                currency: '',
                days: '7',
                country: 'RU',
              })
            }
          >
            Сбросить
          </Button>
          <Button fullWidth onClick={() => onApply(draft)}>
            Показать
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="Город">
          <TextInput
            value={draft.city}
            onChange={(event) => setDraft({ ...draft, city: event.target.value })}
            placeholder="Москва"
          />
        </Field>

        <ChipGroup
          title="Формат работы"
          items={MODES}
          selected={draft.workModes}
          onToggle={(value) => setDraft({ ...draft, workModes: toggle(draft.workModes, value) })}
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

        <div>
          <p className="text-[12px] text-ink-muted">Зарплата от</p>
          <div className="mt-1.5 flex gap-2">
            <TextInput
              value={draft.salaryMin}
              onChange={(event) =>
                setDraft({ ...draft, salaryMin: event.target.value.replace(/\D/g, '') })
              }
              inputMode="numeric"
              placeholder="150 000"
            />
            <select
              value={draft.currency}
              onChange={(event) => setDraft({ ...draft, currency: event.target.value })}
              aria-label="Валюта"
              className="rounded-xl border border-white/10 bg-surface-1 px-3 text-sm text-ink focus:border-emerald/50 focus:outline-none"
            >
              <option value="">Валюта</option>
              <option value="RUB">₽</option>
              <option value="KZT">₸</option>
              <option value="BYN">Br</option>
              <option value="USD">$</option>
              <option value="EUR">€</option>
            </select>
          </div>
        </div>

        <ChipGroup
          title="Страна"
          items={[{ value: 'RU', label: 'Моя страна' }]}
          selected={draft.country ? [draft.country] : []}
          onToggle={(value) => setDraft({ ...draft, country: draft.country === value ? '' : value })}
        />

        <div>
          <p className="text-[12px] text-ink-muted">Дата публикации</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {DAYS.map((item) => (
              <Chip
                key={item.label}
                label={item.label}
                active={item.value !== '' && draft.days === item.value}
                onClick={() => setDraft({ ...draft, days: item.value })}
              />
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
