import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request & { route?: { path?: string } }>();
    const method = request.method;
    const route = request.route?.path ?? 'unknown';

    return next.handle().pipe(
      tap({
        next: () => this.metrics.inc('http_requests_total', { method, route, status: '200' }),
        error: (error: unknown) => {
          const status =
            typeof error === 'object' && error !== null && 'status' in error
              ? String((error as { status: number }).status)
              : '500';
          this.metrics.inc('http_requests_total', { method, route, status });
        },
      }),
    );
  }
}
