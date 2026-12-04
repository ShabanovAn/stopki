import { JwtService } from '@nestjs/jwt';
import type { PlanCode, UserRole, UserStatus } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseEnv, type Env } from '../config/env';
import type {
  AuthRepository,
  AuthUser,
  CreateSessionInput,
  RotateSessionInput,
  SessionRecord,
} from './auth.types';
import { AuthService, type RequestMeta } from './auth.service';
import { buildTelegramUser, signInitData } from '../testing/init-data';
import { TokenService } from './token.service';

const BOT_TOKEN = '123456789:AAHtest_token_for_unit_tests_only_1234567';

const meta: RequestMeta = { ipHash: 'ip-hash', userAgentHash: 'ua-hash' };

function makeEnv(overrides: Record<string, string | undefined> = {}): Env {
  return parseEnv({
    APP_ENV: 'test',
    DATABASE_URL: 'postgresql://stopki:stopki@127.0.0.1:55432/stopki',
    REDIS_URL: 'redis://127.0.0.1:56379',
    JWT_SECRET: 'test-jwt-secret-with-at-least-32-symbols!',
    TELEGRAM_BOT_TOKEN: BOT_TOKEN,
    DEV_AUTH_SECRET: 'dev-secret-for-tests',
    ...overrides,
  });
}

class FakeAuthRepository implements AuthRepository {
  users = new Map<string, AuthUser>();
  sessions = new Map<string, SessionRecord>();
  replays = new Set<string>();
  private sequence = 0;

  async upsertTelegramUser(input: {
    telegramUserId: bigint;
    firstName: string;
    lastName: string | null;
    username: string | null;
    languageCode: string | null;
  }): Promise<AuthUser> {
    for (const user of this.users.values()) {
      if (user.telegramUserId === input.telegramUserId) {
        user.firstName = input.firstName;
        user.lastName = input.lastName;
        user.username = input.username;
        return user;
      }
    }

    const user: AuthUser = {
      id: `user-${++this.sequence}`,
      telegramUserId: input.telegramUserId,
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      languageCode: input.languageCode ?? 'ru',
      status: 'active' as UserStatus,
      onboardingCompletedAt: null,
      roles: ['job_seeker'] as UserRole[],
      plan: 'free' as PlanCode,
    };

    this.users.set(user.id, user);
    return user;
  }

  async findUserById(userId: string): Promise<AuthUser | null> {
    return this.users.get(userId) ?? null;
  }

  async createSession(input: CreateSessionInput): Promise<SessionRecord> {
    const session: SessionRecord = {
      id: `session-${++this.sequence}`,
      userId: input.userId,
      refreshTokenHash: input.refreshTokenHash,
      expiresAt: input.expiresAt,
      revokedAt: null,
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async findSessionByHash(refreshTokenHash: string): Promise<SessionRecord | null> {
    return [...this.sessions.values()].find((session) => session.refreshTokenHash === refreshTokenHash) ?? null;
  }

  async rotateSession(input: RotateSessionInput): Promise<SessionRecord> {
    const previous = this.sessions.get(input.previousSessionId);
    if (!previous || previous.revokedAt !== null) {
      throw new Error('SESSION_ALREADY_ROTATED');
    }
    previous.revokedAt = new Date();
    return this.createSession(input);
  }

  async revokeSession(sessionId: string, revokedAt: Date): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session && session.revokedAt === null) {
      session.revokedAt = revokedAt;
    }
  }

  async revokeAllUserSessions(userId: string, revokedAt: Date): Promise<void> {
    for (const session of this.sessions.values()) {
      if (session.userId === userId && session.revokedAt === null) {
        session.revokedAt = revokedAt;
      }
    }
  }

  async recordTelegramAuthEvent(input: { replayKey: string }): Promise<boolean> {
    if (this.replays.has(input.replayKey)) {
      return false;
    }
    this.replays.add(input.replayKey);
    return true;
  }
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  try {
    await promise;
    expect.fail(`ожидали ошибку ${code}`);
  } catch (error) {
    const response = (error as { getResponse?: () => unknown }).getResponse?.();
    const body = typeof response === 'object' && response !== null ? (response as { code?: string }) : {};
    expect(body.code).toBe(code);
  }
}

describe('AuthService', () => {
  let repo: FakeAuthRepository;
  let service: AuthService;
  let tokens: TokenService;
  let env: Env;

  beforeEach(() => {
    env = makeEnv();
    repo = new FakeAuthRepository();
    tokens = new TokenService(new JwtService({ secret: env.JWT_SECRET }), env);
    service = new AuthService(repo, tokens, env);
  });

  it('логинит по валидному initData и выдаёт токены', async () => {
    const initData = signInitData(buildTelegramUser({ id: 555, firstName: 'Анна' }), BOT_TOKEN);

    const result = await service.loginWithInitData(initData, meta);

    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.expiresIn).toBe(900);
    expect(result.user.firstName).toBe('Анна');
    expect(result.user.plan).toBe('free');
    expect(result.user.roles).toContain('job_seeker');
    expect(repo.sessions.size).toBe(1);
  });

  it('отклоняет повторное использование того же initData', async () => {
    const initData = signInitData(buildTelegramUser(), BOT_TOKEN);
    await service.loginWithInitData(initData, meta);

    await expectCode(service.loginWithInitData(initData, meta), 'AUTH_REPLAY');
    expect(repo.sessions.size).toBe(1);
  });

  it('возвращает 503, если бот не настроен', async () => {
    const envWithoutBot = makeEnv({ TELEGRAM_BOT_TOKEN: undefined });
    const serviceWithoutBot = new AuthService(repo, tokens, envWithoutBot);

    await expectCode(
      serviceWithoutBot.loginWithInitData(signInitData(buildTelegramUser(), BOT_TOKEN), meta),
      'AUTH_DISABLED',
    );
  });

  it('обновляет сессию и отзывает предыдущий refresh', async () => {
    const login = await service.loginWithInitData(signInitData(buildTelegramUser(), BOT_TOKEN), meta);

    const refreshed = await service.refresh(login.refreshToken, meta);
    expect(refreshed.refreshToken).not.toBe(login.refreshToken);

    const payload = await tokens.verifyAccess(refreshed.accessToken);
    expect(payload.sub).toBe(login.user.id);

    await expectCode(service.refresh(login.refreshToken, meta), 'AUTH_REFRESH_REUSED');
  });

  it('при повторном использовании refresh отзывает все сессии', async () => {
    const login = await service.loginWithInitData(signInitData(buildTelegramUser(), BOT_TOKEN), meta);
    const refreshed = await service.refresh(login.refreshToken, meta);

    await expectCode(service.refresh(login.refreshToken, meta), 'AUTH_REFRESH_REUSED');
    await expectCode(service.refresh(refreshed.refreshToken, meta), 'AUTH_REFRESH_REUSED');
  });

  it('отклоняет неизвестный refresh-токен', async () => {
    await expectCode(service.refresh('unknown-token-value-1234567890', meta), 'AUTH_INVALID_REFRESH');
  });

  it('отклоняет истёкшую сессию', async () => {
    const login = await service.loginWithInitData(signInitData(buildTelegramUser(), BOT_TOKEN), meta);
    const session = [...repo.sessions.values()][0];
    if (!session) throw new Error('сессия не создана');
    session.expiresAt = new Date(Date.now() - 1000);

    await expectCode(service.refresh(login.refreshToken, meta), 'AUTH_EXPIRED');
  });

  it('logout отзывает сессию, refresh после него не работает', async () => {
    const login = await service.loginWithInitData(signInitData(buildTelegramUser(), BOT_TOKEN), meta);
    const payload = await tokens.verifyAccess(login.accessToken);

    await service.logout(payload.sid);

    await expectCode(service.refresh(login.refreshToken, meta), 'AUTH_REFRESH_REUSED');
  });

  it('me возвращает профиль и 404 для неизвестного пользователя', async () => {
    const login = await service.loginWithInitData(signInitData(buildTelegramUser(), BOT_TOKEN), meta);

    const me = await service.me(login.user.id);
    expect(me.id).toBe(login.user.id);
    expect(me.onboardingCompleted).toBe(false);

    await expectCode(service.me('missing-user'), 'USER_NOT_FOUND');
  });

  it('dev-вход создаёт пользователя без initData', async () => {
    const result = await service.devLogin(
      { id: 777, first_name: 'Тест', last_name: 'Тестов', username: 'tester', language_code: 'ru' },
      meta,
    );

    expect(result.user.telegramUserId).toBe(777);
    expect(result.user.firstName).toBe('Тест');
  });
});
