import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { z } from 'zod';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { AuthRateLimiter, CurrentUser, JwtAuthGuard } from './auth.guards';
import { AuthService, type RequestMeta } from './auth.service';
import type { AccessTokenPayload } from './token.service';

const initDataBody = z.object({
  initData: z.string().min(10, 'initData слишком короткий').max(8192),
});

const refreshBody = z.object({
  refreshToken: z.string().min(20, 'refreshToken слишком короткий').max(512),
});

const devLoginBody = z.object({
  telegramUserId: z.number().int().positive(),
  firstName: z.string().min(1).max(64).default('Разработчик'),
  lastName: z.string().max(64).optional(),
  username: z.string().max(64).optional(),
});

@Controller({ version: '1' })
export class AuthController {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly auth: AuthService,
    private readonly limiter: AuthRateLimiter,
  ) {}

  @Post('auth/telegram')
  @HttpCode(200)
  async telegram(@Body() body: unknown, @Req() req: Request) {
    const input = parseBody(initDataBody, body);
    await this.limiter.assertAllowed(`auth:tg:${hashIp(req)}`, 20);
    return this.auth.loginWithInitData(input.initData, requestMeta(req));
  }

  @Post('auth/refresh')
  @HttpCode(200)
  async refresh(@Body() body: unknown, @Req() req: Request) {
    const input = parseBody(refreshBody, body);
    await this.limiter.assertAllowed(`auth:refresh:${hashIp(req)}`, 60);
    return this.auth.refresh(input.refreshToken, requestMeta(req));
  }

  @Post('auth/logout')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() auth: AccessTokenPayload) {
    await this.auth.logout(auth.sid);
    return { ok: true };
  }

  @Post('auth/dev-login')
  @HttpCode(200)
  async devLogin(
    @Body() body: unknown,
    @Req() req: Request,
    @Headers('x-dev-secret') providedSecret?: string,
  ) {
    this.assertDevAllowed(providedSecret);
    const input = parseBody(devLoginBody, body);
    return this.auth.devLogin(
      {
        id: input.telegramUserId,
        first_name: input.firstName,
        last_name: input.lastName,
        username: input.username,
        language_code: 'ru',
      },
      requestMeta(req),
    );
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() auth: AccessTokenPayload) {
    return this.auth.me(auth.sub);
  }

  private assertDevAllowed(providedSecret?: string): void {
    if (!this.env.isDevelopment && !this.env.isTest) {
      throw new NotFoundException();
    }
    if (!this.env.DEV_AUTH_SECRET) {
      throw new ServiceUnavailableException({
        code: 'DEV_AUTH_DISABLED',
        message: 'DEV_AUTH_SECRET не задан',
      });
    }

    const expected = createHash('sha256').update(this.env.DEV_AUTH_SECRET).digest();
    const provided = createHash('sha256')
      .update(providedSecret ?? '')
      .digest();

    if (!timingSafeEqual(expected, provided)) {
      throw new BadRequestException({ code: 'DEV_AUTH_FORBIDDEN', message: 'Неверный dev-секрет' });
    }
  }
}

function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Некорректный запрос',
      details: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

function requestMeta(req: Request): RequestMeta {
  return {
    ipHash: hashIp(req),
    userAgentHash: createHash('sha256').update(req.headers['user-agent'] ?? '').digest('hex'),
  };
}

function hashIp(req: Request): string {
  return createHash('sha256')
    .update(req.ip ?? 'unknown')
    .digest('hex')
    .slice(0, 32);
}
