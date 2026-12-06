import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobCard } from '@stopki/shared';
import { useCardStack } from './useCardStack';

function makeJob(index: number): JobCard {
  return {
    id: `0000000${index}-0000-4000-8000-00000000000${index}`,
    title: `Вакансия ${index}`,
    company: 'Компания',
    description: 'Описание',
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    isSalaryNegotiable: true,
    city: null,
    workMode: null,
    employmentType: null,
    experienceLevel: null,
    skills: [],
    publishedAt: null,
    sourceName: null,
    matchScore: 50,
    matchReasons: [],
    verified: false,
  isDemo: true,
  };
}

describe('useCardStack', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('добавляет карточки без дублей и сохраняет порядок', () => {
    const { result } = renderHook(() => useCardStack());

    act(() => {
      result.current.append([makeJob(1), makeJob(2), makeJob(1)]);
    });

    expect(result.current.cards.map((job) => job.id)).toEqual([
      '00000001-0000-4000-8000-000000000001',
      '00000002-0000-4000-8000-000000000002',
    ]);
  });

  it('решение убирает верхнюю карточку и запоминает её для отмены', () => {
    const { result } = renderHook(() => useCardStack());
    act(() => {
      result.current.append([makeJob(1), makeJob(2)]);
    });

    let decision: ReturnType<typeof result.current.decide> = null;
    act(() => {
      decision = result.current.decide('save');
    });

    expect(decision).not.toBeNull();
    expect(result.current.cards).toHaveLength(1);
    expect(result.current.cards[0]?.id).toContain('2');
    expect(result.current.undoItem?.job.id).toContain('1');
    expect(result.current.undoItem?.kind).toBe('save');
  });

  it('отмена возвращает карточку наверх стопки', () => {
    const { result } = renderHook(() => useCardStack());
    act(() => {
      result.current.append([makeJob(1), makeJob(2)]);
    });
    act(() => {
      result.current.decide('skip');
    });

    act(() => {
      result.current.undo();
    });

    expect(result.current.cards.map((job) => job.id)).toEqual([
      '00000001-0000-4000-8000-000000000001',
      '00000002-0000-4000-8000-000000000002',
    ]);
    expect(result.current.undoItem).toBeNull();
  });

  it('после окна отмены карточка не возвращается', () => {
    const { result } = renderHook(() => useCardStack());
    act(() => {
      result.current.append([makeJob(1), makeJob(2)]);
    });
    act(() => {
      result.current.decide('save');
    });

    act(() => {
      vi.advanceTimersByTime(4001);
    });

    expect(result.current.undoItem).toBeNull();
  });

  it('не возвращает уже отменённую карточку при повторном добавлении', () => {
    const { result } = renderHook(() => useCardStack());
    act(() => {
      result.current.append([makeJob(1)]);
    });
    act(() => {
      result.current.decide('skip');
      vi.advanceTimersByTime(4001);
    });

    act(() => {
      result.current.append([makeJob(1)]);
    });

    expect(result.current.cards).toHaveLength(0);
  });

  it('restore возвращает карточку после ошибки сохранения', () => {
    const { result } = renderHook(() => useCardStack());
    act(() => {
      result.current.append([makeJob(1)]);
    });

    let decision: { job: JobCard; kind: 'save' } | null = null;
    act(() => {
      const value = result.current.decide('save');
      decision = value ? { job: value.job, kind: 'save' } : null;
    });

    act(() => {
      if (decision) {
        result.current.restore(decision);
      }
    });

    expect(result.current.cards).toHaveLength(1);
  });
});

