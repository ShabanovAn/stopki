import { describe, expect, it, vi } from 'vitest';
import { TelegramChannelConnector, parseTelegramPosts } from './telegram.connector';

const html = `
<div class="tgme_widget_message_wrap">
  <div class="tgme_widget_message" data-post="stopki_jobs/42">
    <time datetime="2026-12-05T10:00:00+00:00"></time>
    <div class="tgme_widget_message_text js-message_text" dir="auto">
      Frontend-разработчик<br/>Компания: TechNova<br/>Город: Москва<br/>Зарплата: 200 000 - 280 000 руб<br/>React, TypeScript, удалённо
    </div>
  </div>
</div>
<div class="tgme_widget_message_wrap">
  <div class="tgme_widget_message" data-post="stopki_jobs/43">
    <div class="tgme_widget_message_text">Просто новость канала без вакансии</div>
  </div>
</div>
`;

describe('parseTelegramPosts', () => {
  it('достаёт посты с текстом, ссылкой и датой', () => {
    const posts = parseTelegramPosts(html, 'stopki_jobs');

    expect(posts).toHaveLength(2);
    expect(posts[0]).toEqual(
      expect.objectContaining({
        externalId: 'stopki_jobs_42',
        url: 'https://t.me/stopki_jobs/42',
        publishedAt: new Date('2026-12-05T10:00:00+00:00'),
      }),
    );
    expect(posts[0]?.text).toContain('Frontend-разработчик');
  });

  it('пропускает блоки без текста', () => {
    const posts = parseTelegramPosts('<div class="tgme_widget_message_wrap"><div data-post="a/1"></div></div>', 'a');
    expect(posts).toHaveLength(0);
  });
});

describe('TelegramChannelConnector', () => {
  it('берёт канал из config или url и нормализует вакансию', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(html, { status: 200 })),
    );

    const connector = new TelegramChannelConnector();
    const page = await connector.fetchPage(
      { cursor: null, perPage: 10 },
      { url: 'https://t.me/s/stopki_jobs', config: null },
    );

    expect(page.records).toHaveLength(2);
    expect(page.records[0]?.rawText).toContain('Frontend-разработчик');

    const normalized = connector.normalize(page.records[0]!);
    expect(normalized.title).toBe('Frontend-разработчик');
    expect(normalized.salaryMin).toBe(200000);
    expect(normalized.salaryMax).toBe(280000);
    expect(normalized.workMode).toBe('remote');
    expect(normalized.locationCity).toBe('Москва');
    expect(normalized.companyName).toBe('TechNova');
    expect(normalized.skills).toEqual(expect.arrayContaining(['React', 'TypeScript']));
    vi.unstubAllGlobals();
  });

  it('падает без канала в конфиге', async () => {
    const connector = new TelegramChannelConnector();
    await expect(connector.fetchPage({ cursor: null, perPage: 10 })).rejects.toThrow(/Telegram-канал/);
  });
});
