import { describe, expect, it } from 'vitest';
import { canConfirmManually, initialStatus, isTerminal, resolveChannel } from './policy';

describe('applications policy', () => {
  it('вакансия платформы — внутренний отклик', () => {
    expect(resolveChannel('platform')).toBe('internal');
    expect(initialStatus('internal')).toBe('sent');
  });

  it('внешняя вакансия — только переход на источник', () => {
    expect(resolveChannel('external')).toBe('external_redirect');
    expect(initialStatus('external_redirect')).toBe('redirected');
  });

  it('подтвердить вручную можно только внешний отклик', () => {
    expect(canConfirmManually('external_redirect', 'redirected')).toBe(true);
    expect(canConfirmManually('external_redirect', 'sent')).toBe(true);
    expect(canConfirmManually('internal', 'sent')).toBe(false);
  });

  it('закрытые статусы терминальны', () => {
    expect(isTerminal('closed')).toBe(true);
    expect(isTerminal('cancelled')).toBe(true);
    expect(isTerminal('sent')).toBe(false);
  });
});
