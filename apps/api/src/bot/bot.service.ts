import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { DigestService } from '../digest/digest.service';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';

interface TelegramUpdate {
  message?: {
    chat?: { id?: number | string };
    text?: string;
  };
}

interface StartReply {
  chatId: number | string;
  text: string;
  url: string;
}

/** Чистая функция: по update решает, надо ли отвечать и чем. */
export function buildStartReply(update: TelegramUpdate, webAppUrl: string): StartReply | null {
  const chatId = update.message?.chat?.id;
  const text = update.message?.text ?? '';

  if (chatId === undefined || !text.startsWith('/start')) {
    return null;
  }

  return {
    chatId,
    text: 'Стопки — вакансии в один свайп. Нажмите кнопку, чтобы открыть приложение.',
    url: webAppUrl,
  };
}

export function secretEquals(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

@Injectable()
export class BotService {
  private readonly logger = new Logger(BotService.name);

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly digest?: DigestService,
  ) {}

  get configured(): boolean {
    return Boolean(this.env.TELEGRAM_BOT_TOKEN && this.env.BOT_WEBHOOK_SECRET);
  }

  async handleUpdate(secret: string, update: TelegramUpdate): Promise<{ ok: true }> {
    if (!this.configured) {
      throw new ServiceUnavailableException({
        code: 'BOT_DISABLED',
        message: 'Бот не настроен: нужны TELEGRAM_BOT_TOKEN и BOT_WEBHOOK_SECRET',
      });
    }

    if (!secretEquals(secret, this.env.BOT_WEBHOOK_SECRET ?? '')) {
      // Не подтверждаем существование вебхука.
      throw new NotFoundException();
    }

    const reply = buildStartReply(update, this.env.WEBAPP_URL);
    if (reply) {
      await this.sendStartButton(reply);
    }

    return { ok: true };
  }

  private webhookUrl(): string {
    const base = new URL(this.env.WEBAPP_URL).origin;
    return `${base}/api/v1/bot/webhook/${this.env.BOT_WEBHOOK_SECRET}`;
  }

  /** Регистрация вебхука из облака: локальная сеть может не достучаться до Telegram. */
  async registerWebhook(): Promise<{ ok: true; url: string }> {
    if (!this.configured) {
      throw new ServiceUnavailableException({
        code: 'BOT_DISABLED',
        message: 'Бот не настроен: нужны TELEGRAM_BOT_TOKEN и BOT_WEBHOOK_SECRET',
      });
    }

    const url = this.webhookUrl();
    const response = await this.telegram('setWebhook', {
      url,
      allowed_updates: ['message'],
      drop_pending_updates: true,
    });

    if (!response.ok) {
      throw new BadGatewayException({
        code: 'BOT_WEBHOOK_FAILED',
        message: 'Telegram не принял вебхук',
      });
    }

    return { ok: true, url };
  }

  async webhookInfo(): Promise<unknown> {
    if (!this.configured) {
      throw new ServiceUnavailableException({ code: 'BOT_DISABLED', message: 'Бот не настроен' });
    }
    return this.telegram('getWebhookInfo', {});
  }

  async me(): Promise<unknown> {
    return this.telegram('getMe', {});
  }

  async deleteWebhook(): Promise<unknown> {
    return this.telegram('deleteWebhook', { drop_pending_updates: false });
  }

  async updates(): Promise<unknown> {
    return this.telegram('getUpdates', { limit: 20, timeout: 0, allowed_updates: ['message'] });
  }

  async sendStartTo(chatId: number | string): Promise<unknown> {
    const reply: StartReply = {
      chatId,
      text: 'Стопки — вакансии в один свайп. Нажмите кнопку, чтобы открыть приложение.',
      url: this.env.WEBAPP_URL,
    };
    await this.sendStartButton(reply);
    return { ok: true };
  }

  /** Кнопка меню в чате: open app на нашем домене. */
  async setMenuButton(): Promise<unknown> {
    return this.telegram('setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Найти работу',
        web_app: { url: this.env.WEBAPP_URL },
      },
    });
  }

  async menuButton(): Promise<unknown> {
    return this.telegram('getChatMenuButton', {});
  }

  private async telegram(
    method: string,
    payload: Record<string, unknown>,
  ): Promise<{ ok: boolean; result?: unknown; description?: string }> {
    const response = await fetch(`https://api.telegram.org/bot${this.env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });

    const data = (await response.json()) as { ok?: boolean; result?: unknown; description?: string };
    return { ok: response.ok && data.ok === true, result: data.result, description: data.description };
  }

  private async sendStartButton(reply: StartReply): Promise<void> {    try {
      const response = await fetch(
        `https://api.telegram.org/bot${this.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            chat_id: reply.chatId,
            text: reply.text,
            reply_markup: {
              inline_keyboard: [[{ text: 'Найти работу', web_app: { url: reply.url } }]],
            },
          }),
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!response.ok) {
        this.logger.warn(`Telegram sendMessage ответил HTTP ${response.status}`);
      }
    } catch (error) {
      // Вебхук всегда отвечает 200, иначе Telegram будет ретраить бесконечно.
      this.logger.warn(`Не удалось отправить сообщение: ${(error as Error).message}`);
    }
  }
}

export function generateWebhookSecret(): string {
  return randomBytes(24).toString('hex');
}

