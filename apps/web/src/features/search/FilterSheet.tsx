import { useEffect, useState } from 'react';
import type { SearchState } from './search-params';
import { Icon } from '../../shared/ui/Icon';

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

function Chip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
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

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Фильтры поиска">
      <button
        type="button"
        aria-label="Закрыть фильтры"
        onClick={onClose}
        className="absolute inset-0 bg-black/60"
      />

      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] w-full max-w-[480px] flex-col rounded-t-3xl border-t border-white/10 bg-surface-2">
        <div className="flex items-center justify-between px-5 pt-4">
          <h2 className="text-[17px] font-semibold">Фильтры</h2>
          <button type="button" onClick={onClose} aria-label="Закрыть" className="text-ink-muted">
            <Icon name="x" size={20} />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-5 overflow-y-auto px-5 pb-4">
          <label className="block">
            <span className="text-[12px] text-ink-muted">Город</span>
            <input
              value={draft.city}
              onChange={(event) => setDraft({ ...draft, city: event.target.value })}
              placeholder="Москва"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
            />
          </label>

          <div>
            <p className="text-[12px] text-ink-muted">Формат работы</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {MODES.map((mode) => (
                <Chip
                  key={mode.value}
                  label={mode.label}
                  active={draft.workModes.includes(mode.value)}
                  onClick={() => setDraft({ ...draft, workModes: toggle(draft.workModes, mode.value) })}
                />
              ))}
            </div>
          </div>

          <div>
            <p className="text-[12px] text-ink-muted">Занятость</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EMPLOYMENT.map((item) => (
                <Chip
                  key={item.value}
                  label={item.label}
                  active={draft.employmentTypes.includes(item.value)}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      employmentTypes: toggle(draft.employmentTypes, item.value),
                    })
                  }
                />
              ))}
            </div>
          </div>

          <div>
            <p className="text-[12px] text-ink-muted">Опыт</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {EXPERIENCE.map((item) => (
                <Chip
                  key={item.value}
                  label={item.label}
                  active={draft.experienceLevels.includes(item.value)}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      experienceLevels: toggle(draft.experienceLevels, item.value),
                    })
                  }
                />
              ))}
            </div>
          </div>

          <div>
            <p className="text-[12px] text-ink-muted">Зарплата от</p>
            <div className="mt-2 flex gap-2">
              <input
                value={draft.salaryMin}
                onChange={(event) => setDraft({ ...draft, salaryMin: event.target.value.replace(/\D/g, '') })}
                inputMode="numeric"
                placeholder="150 000"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-surface-1 px-4 py-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
              />
              <select
                value={draft.currency}
                onChange={(event) => setDraft({ ...draft, currency: event.target.value })}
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

        <div className="flex gap-3 border-t border-white/5 px-5 py-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
          <button
            type="button"
            onClick={() => setDraft({ ...draft, city: '', workModes: [], employmentTypes: [], experienceLevels: [], salaryMin: '', currency: '', days: '' })}
            className="rounded-xl border border-white/10 px-4 py-3 text-sm text-ink-muted"
          >
            Сбросить
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="flex-1 rounded-xl bg-emerald px-5 py-3 text-sm font-semibold text-bg"
          >
            Показать
          </button>
        </div>
      </div>
    </div>
  );
}
