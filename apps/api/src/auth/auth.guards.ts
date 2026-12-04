import {
  createParamDecorator,
  CanActivate,
  ExecutionContext,
  HttpException,
  Inject,
  Injectable,
  Logger,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { UserRole } from '@prisma/client';
import type { Request } from 'express';
import type Redis from 'ioredis';
import { REDIS } from '../redis/redis.module';
import type { AccessTokenPayload } from './token.service';

export const ROLES_KEY = 'required_roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthenticatedRequest extends Request {
  auth?: AccessTokenPayload;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccessTokenPayload => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.auth) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Требуется авторизация' });
    }
    return request.auth;
  },
);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;

    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'AUTH_REQUIRED', message: 'Требуется авторизация' });
    }

    const token = header.slice('Bearer '.length).trim();

    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
      if (payload.typ !== 'access') {
        throw new Error('Неверный тип токена');
      }
      request.auth = payload;
      return true;
    } catch {
      throw new UnauthorizedException({ code: 'AUTH_INVALID_TOKEN', message: 'Токен недействителен' });
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const roles = request.auth?.roles ?? [];
    if (!required.some((role) => roles.includes(role))) {
      throw new UnauthorizedException({ code: 'FORBIDDEN', message: 'Недостаточно прав' });
    }
    return true;
  }
}

@Injectable()
export class AuthRateLimiter {
  private readonly logger = new Logger(AuthRateLimiter.name);

  constructor(@Inject(REDIS) private readonly redis: Redis | null) {}

  async assertAllowed(key: string, limit = 20, windowSec = 300): Promise<void> {
    if (!this.redis) {
      return;
    }

    const bucket = Math.floor(Date.now() / (windowSec * 1000));
    const redisKey = `rl:${key}:${bucket}`;

    try {
      const count = await this.redis.incr(redisKey);
      if (count === 1) {
        await this.redis.expire(redisKey, windowSec * 2);
      }
      if (count > limit) {
        throw new HttpException(
          { code: 'RATE_LIMITED', message: 'Слишком много попыток, попробуйте позже' },
          429,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }
      // Redis недоступен: не блокируем вход, но фиксируем деградацию.
      this.logger.warn(`Rate limit недоступен: ${(error as Error).message}`);
    }
  }
}
