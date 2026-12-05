import { describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../config/env';
import { BotService, buildStartReply, secretEquals } from './bot.service';

const env = parseEnv({
  APP_ENV: 'test',
  DATABASE_URL: 'postgresql://stopki:stopki@127.0.0.1:55432/stopki',
  REDIS_URL: 'redis://127.0.0.1:56379',
  JWT_SECRET: 'test-jwt-secret-with-at-least-32-symbols!',
  TELEGRAM_BOT_TOKEN: '123456:test-token-value',
  BOT_WEBHOOK_SECRET: 'webhook-secret-1234567890',
  WEBAPP_URL: 'https://stopki.onrender.com/',
});

describe('buildStartReply', () => {
  it('отвечает на /start кнопкой Mini App', () => {
    const reply = buildStartReply({ message: { chat: { id: 42 }, text: '/start' } }, env.WEBAPP_URL);

    expect(reply).toEqual(expect.objectContaining({ chatId: 42, url: env.WEBAPP_URL }));
    expect(reply?.text).toContain('Стопки');
  });

  it('игнорирует другие сообщения и чаты без id', () => {
    expect(buildStartReply({ message: { chat: { id: 42 }, text: 'привет' } }, env.WEBAPP_URL)).toBeNull();
    expect(buildStartReply({ message: { text: '/start' } }, env.WEBAPP_URL)).toBeNull();
  });
});

describe('secretEquals', () => {
  it('сравнивает секреты без утечки длины', () => {
    expect(secretEquals('abc', 'abc')).toBe(true);
    expect(secretEquals('abc', 'abd')).toBe(false);
    expect(secretEquals('abc', 'abcd')).toBe(false);
  });
});

describe('BotService', () => {
  it('не работает без настроенного вебхука', async () => {
    const service = new BotService({ ...env, BOT_WEBHOOK_SECRET: undefined });

    await expect(
      service.handleUpdate('secret', { message: { chat: { id: 1 }, text: '/start' } }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ code: 'BOT_DISABLED' }) });
  });

  it('скрывает вебхук при неверном секрете', async () => {
    const service = new BotService(env);

    await expect(
      service.handleUpdate('wrong-secret-000000', { message: { chat: { id: 1 }, text: '/start' } }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('отправляет кнопку в Telegram при верном секрете', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new BotService(env);

    await service.handleUpdate(env.BOT_WEBHOOK_SECRET ?? '', {
      message: { chat: { id: 42 }, text: '/start' },
    });

    const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit).body)) as {
      chat_id: number;
      reply_markup: { inline_keyboard: Array<Array<{ web_app: { url: string } }>> };
    };
    expect(body.chat_id).toBe(42);
    expect(body.reply_markup.inline_keyboard[0]?.[0]?.web_app.url).toBe(env.WEBAPP_URL);
    vi.unstubAllGlobals();
  });

  it('не роняет вебхук, если Telegram недоступен', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const service = new BotService(env);

    await expect(
      service.handleUpdate(env.BOT_WEBHOOK_SECRET ?? '', { message: { chat: { id: 42 }, text: '/start' } }),
    ).resolves.toEqual({ ok: true });
    vi.unstubAllGlobals();
  });
});
