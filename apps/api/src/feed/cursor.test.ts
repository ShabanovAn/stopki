import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor, type FeedCursor } from './cursor';

describe('feed cursor', () => {
  const cursor: FeedCursor = {
    score: 78,
    publishedAt: '2026-12-02T10:00:00.000Z',
    id: '11111111-1111-4111-8111-111111111111',
  };

  it('кодирует и декодирует позицию', () => {
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it('поддерживает null вместо даты', () => {
    const withNull = { ...cursor, publishedAt: null };
    expect(decodeCursor(encodeCursor(withNull))).toEqual(withNull);
  });

  it('возвращает null для мусора', () => {
    expect(decodeCursor('не-курсор')).toBeNull();
    expect(decodeCursor(Buffer.from('{"score":"высоко"}').toString('base64url'))).toBeNull();
    expect(decodeCursor(Buffer.from('[]').toString('base64url'))).toBeNull();
  });

  it('не падает на пустой строке', () => {
    expect(decodeCursor('')).toBeNull();
  });
});
