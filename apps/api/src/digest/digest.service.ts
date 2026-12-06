import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.module';
import { pickDigestJobs, type DigestJob } from './digest.matching';

interface TelegramMessageUpdate {
  message?: {
    chat?: { id?: number | string };
    text?: string;
  };
}

export interface DigestRunStats {
  users: number;
  sent: number;
  skipped: number;
  errors: number;
}

const MAX_JOBS = 5;

@Injectable()
export class DigestService {
  private readonly logger = new Logger(DigestService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Команды /digest, /digest on, /digest off. Возвращает true, если обработали. */
  async handleUpdate(update: TelegramMessageUpdate): Promise<boolean> {
    const chatId = update.message?.chat?.id;
    const text = update.message?.text?.trim() ?? '';
    const match = /^\/digest(?:@\w+)?(?:\s+(on|off))?$/i.exec(text);

    if (chatId === undefined || !match) {
      return false;
    }

    const user = await this.prisma.user.findUnique({
      where: { telegramUserId: BigInt(String(chatId)) },
      select: { id: true, digestEnabled: true },
    });

    if (!user) {
      await this.send(
        chatId,
        'Сначала откройте приложение «Стопки» через кнопку ниже — после этого включим дайджест.',
      );
      return true;
    }

    if (!match[1]) {
      await this.send(
        chatId,
        user.digestEnabled
          ? 'Дайджест включён: каждый день в 9:00 присылаю 3–5 вакансий за сегодня под ваше основное резюме. Отключить: /digest off'
          : 'Дайджест выключен. Включить: /digest on',
      );
      return true;
    }

    const enabled = match[1].toLowerCase() === 'on';
    await this.prisma.user.update({ where: { id: user.id }, data: { digestEnabled: enabled } });
    await this.send(
      chatId,
      enabled
        ? 'Готово! Каждый день в 9:00 буду присылать 3–5 вакансий за сегодня под ваше основное резюме.'
        : 'Дайджест отключён. Включить снова: /digest on',
    );
    return true;
  }

  /** Утренний прогон. Вызывается cron-задачей в 9:00 МСК. */
  async run(now = new Date()): Promise<DigestRunStats> {
    if (!this.env.TELEGRAM_BOT_TOKEN) {
      throw new Error('TELEGRAM_BOT_TOKEN is not configured');
    }

    const startOfToday = startOfTodayMoscow(now);
    const users = await this.prisma.user.findMany({
      where: { digestEnabled: true, telegramUserId: { not: null } },
      select: { id: true, telegramUserId: true },
    });

    const stats: DigestRunStats = { users: users.length, sent: 0, skipped: 0, errors: 0 };
    if (users.length === 0) {
      return stats;
    }

    const jobs = await this.prisma.job.findMany({
      where: {
        status: 'active',
        dataOrigin: { not: 'demo' },
        firstSeenAt: { gte: startOfToday },
      },
      orderBy: { firstSeenAt: 'desc' },
      take: 200,
      select: {
        id: true,
        title: true,
        companyName: true,
        skills: true,
        locationCity: true,
        salaryMin: true,
        salaryMax: true,
        salaryCurrency: true,
      },
    });

    for (const user of users) {
      const resume = await this.primaryResumeText(user.id);
      if (!resume) {
        stats.skipped += 1;
        continue;
      }

      const applied = await this.prisma.application.findMany({
        where: { userId: user.id },
        select: { jobId: true },
      });
      const skipped = await this.prisma.userJobSignal.findMany({
        where: { userId: user.id, kind: 'skip' },
        select: { jobId: true },
      });
      const excluded = new Set([...applied.map((item) => item.jobId), ...skipped.map((item) => item.jobId)]);

      const candidates = pickDigestJobs(
        resume,
        jobs.filter((job): job is DigestJob & { id: string } => !excluded.has(job.id)),
        MAX_JOBS,
      );

      if (candidates.length === 0) {
        stats.skipped += 1;
        continue;
      }

      try {
        await this.sendDigest(String(user.telegramUserId), candidates);
        stats.sent += 1;
      } catch (error) {
        stats.errors += 1;
        this.logger.warn(`Не удалось отправить дайджест пользователю ${user.id}: ${String(error)}`);
      }
    }

    return stats;
  }

  private async primaryResumeText(userId: string): Promise<string | null> {
    const include = {
      versions: { orderBy: { versionNo: 'desc' as const }, take: 1 },
    };

    const resume =
      (await this.prisma.resume.findFirst({
        where: { userId, isPrimary: true },
        include,
      })) ??
      (await this.prisma.resume.findFirst({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        include,
      }));

    const version = resume?.versions[0];
    const text = (version?.content as { text?: unknown } | null)?.text;
    return typeof text === 'string' ? text : null;
  }

  private async sendDigest(chatId: string, jobs: ReturnType<typeof pickDigestJobs>): Promise<void> {
    const lines = jobs.map((job, index) => {
      const salary =
        job.salaryMin || job.salaryMax
          ? ` · ${formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency)}`
          : '';
      const city = job.locationCity ? ` · ${escapeHtml(job.locationCity)}` : '';
      return `${index + 1}. <b>${escapeHtml(job.title)}</b>\n${escapeHtml(job.companyName)}${city}${salary}`;
    });

    await this.send(
      chatId,
      `Вакансии за сегодня под ваше резюме:\n\n${lines.join('\n\n')}`,
      {
        inline_keyboard: [
          [{ text: 'Открыть Стопки', web_app: { url: this.env.WEBAPP_URL } }],
          [{ text: 'Отписаться', callback_data: 'digest_off' }],
        ],
      },
    );
  }

  private async send(chatId: number | string, text: string, replyMarkup?: unknown): Promise<void> {
    const response = await fetch(
      `https://api.telegram.org/bot${this.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!response.ok) {
      throw new Error(`Telegram sendMessage HTTP ${response.status}`);
    }
  }
}

function startOfTodayMoscow(now: Date): Date {
  const shifted = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - 3 * 60 * 60 * 1000);
}

function formatSalary(min: number | null, max: number | null, currency: string | null): string {
  const symbol = currency === 'RUB' || !currency ? '₽' : currency;
  if (min && max) {
    return `${min.toLocaleString('ru-RU')}–${max.toLocaleString('ru-RU')} ${symbol}`;
  }
  return `${(min ?? max ?? 0).toLocaleString('ru-RU')} ${symbol}`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
