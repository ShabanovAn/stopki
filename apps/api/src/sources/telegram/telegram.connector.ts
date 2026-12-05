import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type {
  Connector,
  ConnectorSource,
  FetchPageParams,
  FetchPageResult,
  NormalizedVacancy,
  RawVacancyRecord,
} from '../connector.types';

/**
 * Публичные Telegram-каналы через веб-превью t.me/s/<channel>.
 * Текст поста сохраняется целиком; поля извлекаются эвристиками,
 * дальше их может уточнить LLM-пайплайн.
 */
@Injectable()
export class TelegramChannelConnector implements Connector {
  readonly slug = 'telegram';
  readonly hosts = ['t.me', 'telegram.me'];

  async fetchPage({ perPage }: FetchPageParams, source?: ConnectorSource): Promise<FetchPageResult> {
    const channel = this.channelFrom(source);
    const response = await fetch(`https://t.me/s/${channel}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
      },
      signal: AbortSignal.timeout(20_000),
    });

    if (!response.ok) {
      throw new Error(`t.me ответил HTTP ${response.status} для канала ${channel}`);
    }

    const html = await response.text();
    const posts = parseTelegramPosts(html, channel).slice(0, perPage);

    return {
      records: posts.map((post) => ({
        externalId: post.externalId,
        url: post.url,
        publishedAt: post.publishedAt,
        payload: { channel, text: post.text },
        rawText: post.text,
      })),
      nextCursor: null,
      hasMore: false,
      httpStatus: response.status,
    };
  }

  normalize(record: RawVacancyRecord): NormalizedVacancy {
    const text = record.rawText ?? '';
    const title = firstLine(text) || 'Вакансия из Telegram';
    const city = matchCity(text);
    const salary = matchSalary(text);
    const company = matchCompany(text) ?? 'Компания не указана';

    return {
      externalId: record.externalId,
      url: record.url,
      title,
      titleNormalized: title.toLowerCase(),
      companyName: company,
      description: text,
      salaryMin: salary.min,
      salaryMax: salary.max,
      salaryCurrency: salary.min || salary.max ? 'RUB' : null,
      locationCity: city,
      countryCode: 'RU',
      workMode: /удал[её]н|remote/i.test(text) ? 'remote' : null,
      employmentType: /частичн|part-time/i.test(text) ? 'part_time' : 'full_time',
      experienceLevel: null,
      skills: extractSkills(text),
      publishedAt: record.publishedAt,
      contentHash: createHash('sha256')
        .update(`${title}|${company}|${city ?? ''}|${record.url}`)
        .digest('hex'),
    };
  }

  private channelFrom(source?: ConnectorSource): string {
    const config = source?.config as { channel?: string } | null | undefined;
    const fromConfig = config?.channel;
    if (fromConfig) {
      return fromConfig.replace(/^@/, '');
    }

    const url = source?.url ?? '';
    const match = url.match(/t\.me\/(?:s\/)?([A-Za-z0-9_]+)/);
    if (match?.[1]) {
      return match[1];
    }

    throw new Error('Не указан Telegram-канал: задайте config.channel или url вида t.me/s/<канал>');
  }
}

interface ParsedPost {
  externalId: string;
  url: string;
  text: string;
  publishedAt: Date | null;
}

export function parseTelegramPosts(html: string, channel: string): ParsedPost[] {
  const blocks = html.split('tgme_widget_message_wrap');
  const posts: ParsedPost[] = [];

  for (const block of blocks) {
    const postMatch = block.match(/data-post="([^"]+)"/);
    if (!postMatch) {
      continue;
    }

    const textMatch = block.match(
      /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/,
    );
    const timeMatch = block.match(/<time[^>]*datetime="([^"]+)"/);

    const text = textMatch ? decodeHtml(stripTags(textMatch[1] ?? '')) : '';
    if (!text.trim()) {
      continue;
    }

    const [postChannel, messageId] = postMatch[1]!.split('/');
    posts.push({
      externalId: `${postChannel}_${messageId}`,
      url: `https://t.me/${postChannel}/${messageId}`,
      text: text.trim(),
      publishedAt: timeMatch ? new Date(timeMatch[1]!) : null,
    });
  }

  return posts;
}

function stripTags(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ');
}

function decodeHtml(value: string): string {
  return value
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function firstLine(text: string): string {
  return (text.split('\n').find((line) => line.trim().length > 2) ?? '').trim().slice(0, 120);
}

function matchCity(text: string): string | null {
  const match = text.match(
    /(?:город|г\.|локация)\s*:?\s*([А-ЯЁ][а-яё-]+(?:[ \t][А-ЯЁ][а-яё-]+)?)/i,
  );
  return match?.[1] ?? null;
}

function matchCompany(text: string): string | null {
  const match = text.match(/(?:компания|работодатель)\s*[:\-]\s*([^\n]{2,60})/i);
  return match?.[1]?.trim() ?? null;
}

function matchSalary(text: string): { min: number | null; max: number | null } {
  const range = text.match(/(\d[\d\s]{3,})\s*[-–—]\s*(\d[\d\s]{3,})\s*(?:₽|руб)/i);
  if (range) {
    return { min: Number(range[1]!.replace(/\s/g, '')), max: Number(range[2]!.replace(/\s/g, '')) };
  }
  const single = text.match(/(\d[\d\s]{3,})\s*(?:₽|руб)/i);
  return { min: single ? Number(single[1]!.replace(/\s/g, '')) : null, max: null };
}

function extractSkills(text: string): string[] {
  const known = ['React', 'TypeScript', 'Python', 'Java', 'SQL', 'Figma', 'Excel', '1C', '1С', 'Docker', 'Kubernetes'];
  return known.filter((skill) => text.toLowerCase().includes(skill.toLowerCase()));
}
