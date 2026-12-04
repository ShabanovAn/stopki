import { useCallback } from 'react';
import type { DecisiveSignal } from '@stopki/shared';
import { apiRequest } from '../../shared/lib/api-client';

export function useSignals() {
  const record = useCallback(async (jobId: string, kind: DecisiveSignal) => {
    await apiRequest('/feed/signals', {
      method: 'POST',
      body: { signals: [{ jobId, kind }] },
    });
  }, []);

  const undo = useCallback(async (jobId: string) => {
    await apiRequest(`/feed/signals/${jobId}`, { method: 'DELETE' });
  }, []);

  return { record, undo };
}
