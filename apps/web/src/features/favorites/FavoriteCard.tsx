import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { FavoriteItem } from '@stopki/shared';
import { JobCardBody } from '../feed/JobCard';
import { Icon } from '../../shared/ui/Icon';

interface FavoriteCardProps {
  item: FavoriteItem;
  onDelete: () => void;
  onSaveNote: (note: string | null) => Promise<void>;
}

export function FavoriteCard({ item, onDelete, onSaveNote }: FavoriteCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.note ?? '');
  const [saving, setSaving] = useState(false);

  const save = async (value: string | null): Promise<void> => {
    setSaving(true);
    try {
      await onSaveNote(value);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <Link to={`/jobs/${item.id}`} className="block">
        <JobCardBody job={item} />
      </Link>

      <div className="rounded-2xl border border-emerald/15 bg-surface-1 px-4 py-3">
        {editing ? (
          <div>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Например: уточнить про гибрид и вилку"
              className="w-full resize-none rounded-xl border border-white/10 bg-surface-2 px-3 py-2 text-[13px] text-ink placeholder:text-ink-muted/60 focus:border-emerald/50 focus:outline-none"
            />
            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setDraft(item.note ?? '');
                  setEditing(false);
                }}
                className="text-[12px] text-ink-muted"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void save(draft.trim() ? draft.trim() : null)}
                className="rounded-lg bg-emerald px-3 py-1.5 text-[12px] font-semibold text-bg disabled:opacity-50"
              >
                {saving ? 'Сохраняем…' : 'Сохранить'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {item.note ? (
                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">{item.note}</p>
              ) : (
                <p className="text-[12px] text-ink-muted">Заметка о вакансии</p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraft(item.note ?? '');
                  setEditing(true);
                }}
                className="text-[12px] text-emerald-light"
              >
                {item.note ? 'Изменить' : 'Добавить'}
              </button>
              <button
                type="button"
                onClick={onDelete}
                aria-label="Удалить из избранного"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-ink-muted"
              >
                <Icon name="x" size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
