export interface FavoriteCursor {
  createdAt: string;
  jobId: string;
}

export function encodeFavoriteCursor(cursor: FavoriteCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function decodeFavoriteCursor(raw: string): FavoriteCursor | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null) {
      return null;
    }
    const value = parsed as Record<string, unknown>;
    if (typeof value.createdAt !== 'string' || typeof value.jobId !== 'string') {
      return null;
    }
    if (Number.isNaN(Date.parse(value.createdAt))) {
      return null;
    }
    return { createdAt: value.createdAt, jobId: value.jobId };
  } catch {
    return null;
  }
}
