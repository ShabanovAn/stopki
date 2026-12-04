/**
 * Курсор ленты: позиция последней отданной карточки в порядке
 * «скор по убыванию → дата по убыванию → id по возрастанию».
 *
 * Скор считается в памяти, поэтому keyset-курсор хранит не только id:
 * без скора и даты следующая страница «прыгала» бы после каждого свайпа.
 */
export interface FeedCursor {
  score: number;
  publishedAt: string | null;
  id: string;
}

export function encodeCursor(cursor: FeedCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): FeedCursor | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const value = parsed as Record<string, unknown>;
    if (typeof value.score !== 'number' || typeof value.id !== 'string') {
      return null;
    }
    if (typeof value.publishedAt !== 'string' && value.publishedAt !== null) {
      return null;
    }
    return { score: value.score, publishedAt: value.publishedAt, id: value.id };
  } catch {
    return null;
  }
}
