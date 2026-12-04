import type { ApplicationChannel, ApplicationStatus, JobOwnerType } from '@prisma/client';

export function resolveChannel(ownerType: JobOwnerType): ApplicationChannel {
  return ownerType === 'platform' ? 'internal' : 'external_redirect';
}

/**
 * Внутренний отклик подтверждает платформа — он сразу «отправлен».
 * Внешний только перенаправляет: статус sent появляется лишь после ручного подтверждения.
 */
export function initialStatus(channel: ApplicationChannel): ApplicationStatus {
  return channel === 'internal' ? 'sent' : 'redirected';
}

export function canConfirmManually(channel: ApplicationChannel, status: ApplicationStatus): boolean {
  return channel === 'external_redirect' && (status === 'redirected' || status === 'sent');
}

export function isTerminal(status: ApplicationStatus): boolean {
  return status === 'closed' || status === 'cancelled';
}
