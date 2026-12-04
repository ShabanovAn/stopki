import { Injectable } from '@nestjs/common';

type Labels = Record<string, string>;

function formatLabels(labels: Labels): string {
  const entries = Object.entries(labels).filter(([, value]) => value.length > 0);
  if (entries.length === 0) {
    return '';
  }
  return `{${entries.map(([key, value]) => `${key}="${value.replace(/"/g, "'")}"`).join(',')}}`;
}

@Injectable()
export class MetricsService {
  private readonly counters = new Map<string, { name: string; labels: Labels; value: number }>();
  private readonly startedAt = Date.now();

  inc(name: string, labels: Labels = {}, delta = 1): void {
    const key = `${name}${formatLabels(labels)}`;
    const current = this.counters.get(key);
    if (current) {
      current.value += delta;
      return;
    }
    this.counters.set(key, { name, labels, value: delta });
  }

  uptimeSeconds(): number {
    return Math.round((Date.now() - this.startedAt) / 1000);
  }

  /** Текст в формате Prometheus exposition. */
  render(gauges: Array<{ name: string; labels?: Labels; value: number }> = []): string {
    const lines: string[] = [];

    lines.push('# HELP stopki_uptime_seconds Время работы процесса с момента старта');
    lines.push('# TYPE stopki_uptime_seconds gauge');
    lines.push(`stopki_uptime_seconds ${this.uptimeSeconds()}`);

    const counters = [...this.counters.values()];
    if (counters.length > 0) {
      lines.push('# HELP stopki_http_requests_total HTTP-запросы по маршрутам и статусам');
      lines.push('# TYPE stopki_http_requests_total counter');
      for (const counter of counters) {
        lines.push(`stopki_${counter.name}${formatLabels(counter.labels)} ${counter.value}`);
      }
    }

    for (const gauge of gauges) {
      lines.push(`stopki_${gauge.name}${formatLabels(gauge.labels ?? {})} ${gauge.value}`);
    }

    return `${lines.join('\n')}\n`;
  }
}
