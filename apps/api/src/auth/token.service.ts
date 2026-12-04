import { Injectable, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { PlanCode, UserRole } from '@prisma/client';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import type { AuthUser } from './auth.types';

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  roles: UserRole[];
  typ: 'access';
}

export interface AccessToken {
  token: string;
  expiresIn: number;
}

export interface RefreshToken {
  token: string;
  hash: string;
  expiresAt: Date;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  signAccess(input: { userId: string; sessionId: string; roles: UserRole[] }): Promise<AccessToken> {
    return this.jwt
      .signAsync(
        { sub: input.userId, sid: input.sessionId, roles: input.roles, typ: 'access' },
        { expiresIn: this.env.ACCESS_TTL_SEC },
      )
      .then((token) => ({ token, expiresIn: this.env.ACCESS_TTL_SEC }));
  }

  verifyAccess(token: string): Promise<AccessTokenPayload> {
    return this.jwt.verifyAsync<AccessTokenPayload>(token);
  }

  createRefresh(): RefreshToken {
    const token = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + this.env.REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
    return { token, hash: hashRefreshToken(token), expiresAt };
  }

  hashRefresh(token: string): string {
    return hashRefreshToken(token);
  }
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface MeResponse {
  id: string;
  telegramUserId: number | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  languageCode: string;
  roles: UserRole[];
  onboardingCompleted: boolean;
  plan: PlanCode;
}

export function toMe(user: AuthUser): MeResponse {
  return {
    id: user.id,
    telegramUserId: user.telegramUserId === null ? null : Number(user.telegramUserId),
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    languageCode: user.languageCode,
    roles: user.roles,
    onboardingCompleted: user.onboardingCompletedAt !== null,
    plan: user.plan,
  };
}
