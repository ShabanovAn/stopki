import { Injectable } from '@nestjs/common';
import { Prisma, type PlanCode, type UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.module';
import type {
  AuthRepository,
  AuthUser,
  CreateSessionInput,
  RotateSessionInput,
  SessionRecord,
} from './auth.types';

const userInclude = Prisma.validator<Prisma.UserDefaultArgs>()({
  include: {
    roles: { select: { role: true } },
    entitlement: { select: { planCode: true } },
  },
});

type UserWithRelations = Prisma.UserGetPayload<typeof userInclude>;

function mapUser(user: UserWithRelations): AuthUser {
  return {
    id: user.id,
    telegramUserId: user.telegramUserId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    languageCode: user.languageCode,
    status: user.status as UserStatus,
    onboardingCompletedAt: user.onboardingCompletedAt,
    roles: user.roles.map((row) => row.role),
    plan: (user.entitlement?.planCode ?? 'free') as PlanCode,
  };
}

@Injectable()
export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsertTelegramUser(input: {
    telegramUserId: bigint;
    firstName: string;
    lastName: string | null;
    username: string | null;
    languageCode: string | null;
  }): Promise<AuthUser> {
    try {
      const user = await this.prisma.user.upsert({
        where: { telegramUserId: input.telegramUserId },
        create: {
          telegramUserId: input.telegramUserId,
          firstName: input.firstName,
          lastName: input.lastName,
          username: input.username,
          languageCode: input.languageCode ?? 'ru',
          roles: { create: [{ role: 'job_seeker' }] },
          entitlement: { create: { planCode: 'free', source: 'default' } },
        },
        update: {
          firstName: input.firstName,
          lastName: input.lastName,
          username: input.username,
          ...(input.languageCode ? { languageCode: input.languageCode } : {}),
        },
        include: userInclude.include,
      });

      return mapUser(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new Error('Тариф free отсутствует в БД: выполните `pnpm db:seed`', { cause: error });
      }
      throw error;
    }
  }

  async findUserById(userId: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: userInclude.include });
    return user ? mapUser(user) : null;
  }

  async createSession(input: CreateSessionInput): Promise<SessionRecord> {
    const session = await this.prisma.authSession.create({
      data: {
        userId: input.userId,
        refreshTokenHash: input.refreshTokenHash,
        expiresAt: input.expiresAt,
        ipHash: input.ipHash ?? null,
        userAgentHash: input.userAgentHash ?? null,
        rotatedFrom: input.rotatedFrom ?? null,
      },
    });

    return this.mapSession(session);
  }

  async findSessionByHash(refreshTokenHash: string): Promise<SessionRecord | null> {
    const session = await this.prisma.authSession.findUnique({ where: { refreshTokenHash } });
    return session ? this.mapSession(session) : null;
  }

  async rotateSession(input: RotateSessionInput): Promise<SessionRecord> {
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const revoked = await tx.authSession.updateMany({
        where: { id: input.previousSessionId, revokedAt: null },
        data: { revokedAt: now },
      });

      if (revoked.count === 0) {
        throw new Error('SESSION_ALREADY_ROTATED');
      }

      const created = await tx.authSession.create({
        data: {
          userId: input.userId,
          refreshTokenHash: input.refreshTokenHash,
          expiresAt: input.expiresAt,
          ipHash: input.ipHash ?? null,
          userAgentHash: input.userAgentHash ?? null,
          rotatedFrom: input.previousSessionId,
        },
      });

      return this.mapSession(created);
    });
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async revokeAllUserSessions(userId: string, revokedAt: Date): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async recordTelegramAuthEvent(input: {
    telegramUserId: bigint;
    authDate: Date;
    replayKey: string;
    ipHash: string | null;
  }): Promise<boolean> {
    try {
      await this.prisma.telegramAuthEvent.create({
        data: {
          telegramUserId: input.telegramUserId,
          authDate: input.authDate,
          replayKey: input.replayKey,
          ipHash: input.ipHash,
        },
      });
      return true;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return false;
      }
      throw error;
    }
  }

  private mapSession(session: {
    id: string;
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    revokedAt: Date | null;
  }): SessionRecord {
    return {
      id: session.id,
      userId: session.userId,
      refreshTokenHash: session.refreshTokenHash,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
    };
  }
}

