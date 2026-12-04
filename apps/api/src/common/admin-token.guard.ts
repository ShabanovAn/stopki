import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';

/**
 * Временный доступ к админ-API по токену (источники, модерация).
 * Заменяется RBAC-ролью moderator/admin вместе с админ-панелью.
 */
@Injectable()
export class AdminTokenGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.env.ADMIN_API_TOKEN) {
      throw new ServiceUnavailableException({
        code: 'ADMIN_DISABLED',
        message: 'Админ-API отключён: не задан ADMIN_API_TOKEN',
      });
    }

    const request = context.switchToHttp().getRequest<Request>();
    const provided = createHash('sha256')
      .update(request.header('x-admin-token') ?? '')
      .digest();
    const expected = createHash('sha256').update(this.env.ADMIN_API_TOKEN).digest();

    if (!timingSafeEqual(provided, expected)) {
      throw new UnauthorizedException({ code: 'ADMIN_FORBIDDEN', message: 'Неверный админ-токен' });
    }

    return true;
  }
}
