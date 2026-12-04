import { describe, expect, it } from 'vitest';
import { decodeFavoriteCursor, encodeFavoriteCursor } from './favorites-cursor';

describe('favorites cursor', () => {
  const cursor = {
    createdAt: '2026-12-04T10:00:00.000Z',
    jobId: '11111111-1111-4111-8111-111111111111',
  };

  it('кодирует и декодирует позицию', () => {
    expect(decodeFavoriteCursor(encodeFavoriteCursor(cursor))).toEqual(cursor);
  });

  it('отклоняет мусор', () => {
    expect(decodeFavoriteCursor('не-курсор')).toBeNull();
    expect(decodeFavoriteCursor(Buffer.from('{"createdAt":1}').toString('base64url'))).toBeNull();
  });

  it('отклоняет некорректную дату', () => {
    const broken = Buffer.from(JSON.stringify({ createdAt: 'вчера', jobId: cursor.jobId })).toString(
      'base64url',
    );
    expect(decodeFavoriteCursor(broken)).toBeNull();
  });
});
