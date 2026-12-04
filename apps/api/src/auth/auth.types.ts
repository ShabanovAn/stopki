import type { PlanCode, UserRole, UserStatus } from '@prisma/client';

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

export interface AuthUser {
  id: string;
  telegramUserId: bigint | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string;
  status: UserStatus;
  onboardingCompletedAt: Date | null;
  roles: UserRole[];
  plan: PlanCode;
}

export interface SessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface CreateSessionInput {
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  ipHash?: string | null;
  userAgentHash?: string | null;
  rotatedFrom?: string | null;
}

export interface RotateSessionInput extends CreateSessionInput {
  previousSessionId: string;
}

export interface AuthRepository {
  upsertTelegramUser(input: {
    telegramUserId: bigint;
    firstName: string;
    lastName: string | null;
    username: string | null;
    languageCode: string | null;
  }): Promise<AuthUser>;

  findUserById(userId: string): Promise<AuthUser | null>;

  createSession(input: CreateSessionInput): Promise<SessionRecord>;

  findSessionByHash(refreshTokenHash: string): Promise<SessionRecord | null>;

  rotateSession(input: RotateSessionInput): Promise<SessionRecord>;

  revokeSession(sessionId: string, revokedAt: Date): Promise<void>;

  revokeAllUserSessions(userId: string, revokedAt: Date): Promise<void>;

  /** true — событие записано, false — такой initData уже использован (replay). */
  recordTelegramAuthEvent(input: {
    telegramUserId: bigint;
    authDate: Date;
    replayKey: string;
    ipHash: string | null;
  }): Promise<boolean>;
}
