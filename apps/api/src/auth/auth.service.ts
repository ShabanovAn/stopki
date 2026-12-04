import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { AUTH_REPOSITORY, type AuthRepository } from './auth.types';
import { InitDataError, verifyInitData, type TelegramUser } from './init-data';
import { TokenService, toMe, type MeResponse } from './token.service';

export interface RequestMeta {
  ipHash: string | null;
  userAgentHash: string | null;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: MeResponse;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repo: AuthRepository,
    private readonly tokens: TokenService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async loginWithInitData(initData: string, meta: RequestMeta): Promise<AuthResult> {
    if (!this.env.TELEGRAM_BOT_TOKEN) {
      throw new ServiceUnavailableException({
        code: 'AUTH_DISABLED',
        message: 'Вход через Telegram не настроен: отсутствует TELEGRAM_BOT_TOKEN',
      });
    }

    let verified;
    try {
      verified = verifyInitData(initData, this.env.TELEGRAM_BOT_TOKEN, {
        maxAgeSec: this.env.INITDATA_MAX_AGE_SEC,
      });
    } catch (error) {
      if (error instanceof InitDataError) {
        throw new UnauthorizedException({ code: error.code, message: error.message });
      }
      throw error;
    }

    const isFresh = await this.repo.recordTelegramAuthEvent({
      telegramUserId: BigInt(verified.user.id),
      authDate: verified.authDate,
      replayKey: verified.replayKey,
      ipHash: meta.ipHash,
    });

    if (!isFresh) {
      throw new UnauthorizedException({
        code: 'AUTH_REPLAY',
        message: 'Этот initData уже был использован, откройте приложение заново',
      });
    }

    const user = await this.repo.upsertTelegramUser({
      telegramUserId: BigInt(verified.user.id),
      firstName: verified.user.first_name,
      lastName: verified.user.last_name ?? null,
      username: verified.user.username ?? null,
      languageCode: verified.user.language_code ?? null,
    });

    return this.issueSession(user, meta);
  }

  /**
   * Вход без Telegram — только для локальной разработки.
   * Доступность метода проверяет контроллер по APP_ENV и DEV_AUTH_SECRET.
   */
  async devLogin(user: TelegramUser, meta: RequestMeta): Promise<AuthResult> {
    const record = await this.repo.upsertTelegramUser({
      telegramUserId: BigInt(user.id),
      firstName: user.first_name,
      lastName: user.last_name ?? null,
      username: user.username ?? null,
      languageCode: user.language_code ?? null,
    });

    return this.issueSession(record, meta);
  }

  async refresh(refreshToken: string, meta: RequestMeta): Promise<AuthResult> {
    if (!refreshToken) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID_REFRESH', message: 'Нет refresh-токена' });
    }

    const session = await this.repo.findSessionByHash(this.tokens.hashRefresh(refreshToken));

    if (!session) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID_REFRESH', message: 'Сессия не найдена' });
    }

    if (session.revokedAt !== null) {
      // Повторное использование отозванного токена — признак компрометации.
      await this.repo.revokeAllUserSessions(session.userId, new Date());
      throw new UnauthorizedException({
        code: 'AUTH_REFRESH_REUSED',
        message: 'Сессия отозвана, войдите заново',
      });
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException({ code: 'AUTH_EXPIRED', message: 'Сессия истекла' });
    }

    const user = await this.repo.findUserById(session.userId);
    if (!user) {
      throw new UnauthorizedException({ code: 'AUTH_INVALID_REFRESH', message: 'Пользователь не найден' });
    }
    if (user.status !== 'active') {
      throw new ForbiddenException({ code: 'ACCOUNT_BLOCKED', message: 'Аккаунт заблокирован' });
    }

    const nextRefresh = this.tokens.createRefresh();

    let rotated;
    try {
      rotated = await this.repo.rotateSession({
        previousSessionId: session.id,
        userId: user.id,
        refreshTokenHash: nextRefresh.hash,
        expiresAt: nextRefresh.expiresAt,
        ipHash: meta.ipHash,
        userAgentHash: meta.userAgentHash,
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'SESSION_ALREADY_ROTATED') {
        await this.repo.revokeAllUserSessions(user.id, new Date());
        throw new UnauthorizedException({
          code: 'AUTH_REFRESH_REUSED',
          message: 'Сессия уже обновлялась, войдите заново',
        });
      }
      throw error;
    }

    const access = await this.tokens.signAccess({
      userId: user.id,
      sessionId: rotated.id,
      roles: user.roles,
    });

    return {
      accessToken: access.token,
      refreshToken: nextRefresh.token,
      expiresIn: access.expiresIn,
      user: toMe(user),
    };
  }

  async logout(sessionId: string): Promise<void> {
    await this.repo.revokeSession(sessionId, new Date());
  }

  async me(userId: string): Promise<MeResponse> {
    const user = await this.repo.findUserById(userId);
    if (!user) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'Пользователь не найден' });
    }
    if (user.status !== 'active') {
      throw new ForbiddenException({ code: 'ACCOUNT_BLOCKED', message: 'Аккаунт заблокирован' });
    }
    return toMe(user);
  }

  private async issueSession(
    user: Awaited<ReturnType<AuthRepository['upsertTelegramUser']>>,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    if (user.status !== 'active') {
      throw new ForbiddenException({ code: 'ACCOUNT_BLOCKED', message: 'Аккаунт заблокирован' });
    }

    const refresh = this.tokens.createRefresh();
    const session = await this.repo.createSession({
      userId: user.id,
      refreshTokenHash: refresh.hash,
      expiresAt: refresh.expiresAt,
      ipHash: meta.ipHash,
      userAgentHash: meta.userAgentHash,
    });

    const access = await this.tokens.signAccess({
      userId: user.id,
      sessionId: session.id,
      roles: user.roles,
    });

    return {
      accessToken: access.token,
      refreshToken: refresh.token,
      expiresIn: access.expiresIn,
      user: toMe(user),
    };
  }
}
