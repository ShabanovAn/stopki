import { useCallback, useEffect, useRef, useState } from 'react';
import type { DecisiveSignal, JobCard } from '@stopki/shared';

export interface StackDecision {
  job: JobCard;
  kind: DecisiveSignal;
}

const UNDO_WINDOW_MS = 4000;

/**
 * Локальная стопка карточек: что показано, что решено и что можно отменить.
 * Сервер — источник правды по решениям; здесь только порядок показа и окно отмены.
 */
export function useCardStack() {
  const [cards, setCards] = useState<JobCard[]>([]);
  const [undoItem, setUndoItem] = useState<StackDecision | null>(null);
  const decided = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const append = useCallback((incoming: JobCard[]) => {
    setCards((current) => {
      const seen = new Set(current.map((card) => card.id));
      const fresh: JobCard[] = [];

      for (const card of incoming) {
        if (seen.has(card.id) || decided.current.has(card.id)) {
          continue;
        }
        seen.add(card.id);
        fresh.push(card);
      }

      return fresh.length > 0 ? [...current, ...fresh] : current;
    });
  }, []);

  const decide = useCallback(
    (kind: DecisiveSignal): StackDecision | null => {
      const job = cards[0];
      if (!job) {
        return null;
      }

      decided.current.add(job.id);
      setCards(cards.slice(1));
      setUndoItem({ job, kind });

      clearTimer();
      timer.current = setTimeout(() => setUndoItem(null), UNDO_WINDOW_MS);

      return { job, kind };
    },
    [cards, clearTimer],
  );

  const restore = useCallback(
    (decision: StackDecision) => {
      decided.current.delete(decision.job.id);
      setCards((current) => [decision.job, ...current]);
    },
    [],
  );

  const undo = useCallback((): StackDecision | null => {
    if (!undoItem) {
      return null;
    }
    clearTimer();
    restore(undoItem);
    setUndoItem(null);
    return undoItem;
  }, [undoItem, clearTimer, restore]);

  return {
    cards,
    top: cards[0] ?? null,
    undoItem,
    append,
    decide,
    undo,
    restore,
  };
}
