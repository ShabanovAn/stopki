import { describe, expect, it } from 'vitest';
import { MetricsService } from './metrics.service';

describe('MetricsService', () => {
  it('считает счётчики по метке и отдаёт Prometheus-формат', () => {
    const metrics = new MetricsService();
    metrics.inc('http_requests_total', { method: 'GET', route: '/api/v1/feed', status: '200' });
    metrics.inc('http_requests_total', { method: 'GET', route: '/api/v1/feed', status: '200' });
    metrics.inc('http_requests_total', { method: 'POST', route: '/api/v1/auth', status: '401' });

    const text = metrics.render([{ name: 'jobs_active', labels: { origin: 'live' }, value: 4 }]);

    expect(text).toContain(
      'stopki_http_requests_total{method="GET",route="/api/v1/feed",status="200"} 2',
    );
    expect(text).toContain(
      'stopki_http_requests_total{method="POST",route="/api/v1/auth",status="401"} 1',
    );
    expect(text).toContain('stopki_jobs_active{origin="live"} 4');
    expect(text).toContain('stopki_uptime_seconds');
  });

  it('экранирует кавычки в метках', () => {
    const metrics = new MetricsService();
    metrics.inc('custom_total', { route: 'a"b' });

    expect(metrics.render()).toContain(`route="a'b"`);
  });
});
