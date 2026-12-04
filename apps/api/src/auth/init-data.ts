import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';

export const telegramUserSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().min(1).max(128),
  last_name: z.string().max(128).optional(),
  username: z.string().max(64).optional(),
  language_code: z.string().max(16).optional(),
  is_premium: z.boolean().optional(),
});

export type TelegramUser = z.infer<typeof telegramUserSchema>;

export type InitDataErrorCode =
  | 'AUTH_MISSING_INIT_DATA'
  | 'AUTH_INVALID_SIGNATURE'
  | 'AUTH_INVALID_PAYLOAD'
  | 'AUTH_EXPIRED';

export class InitDataError extends Error {
  constructor(
    public readonly code: InitDataErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'InitDataError';
  }
}

export interface VerifiedInitData {
  user: TelegramUser;
  authDate: Date;
  replayKey: string;
  queryId: string | null;
  startParam: string | null;
}

export interface VerifyInitDataOptions {
  /** Максимальный возраст initData в секундах. */
  maxAgeSec: number;
  /** Текущее время — подставляется в тестах. */
  now?: Date;
  /** Допустимое расхождение часов в будущее. */
  clockSkewSec?: number;
}

/**
 * Проверяет подпись Telegram WebApp initData по официальному алгоритму:
 *   secret = HMAC_SHA256("WebAppData", bot_token)
 *   hash   = HMAC_SHA256(secret, data_check_string)
 * где data_check_string — все пары key=value (кроме hash), отсортированные по ключу.
 */
export function verifyInitData(
  rawInitData: string,
  botToken: string,
  options: VerifyInitDataOptions,
): VerifiedInitData {
  if (!rawInitData || rawInitData.trim().length === 0) {
    throw new InitDataError('AUTH_MISSING_INIT_DATA', 'initData не передан');
  }
  if (!botToken) {
    throw new InitDataError('AUTH_INVALID_PAYLOAD', 'Проверка подписи недоступна: не задан TELEGRAM_BOT_TOKEN');
  }

  const params = new URLSearchParams(rawInitData);
  const providedHash = params.get('hash');
  if (!providedHash) {
    throw new InitDataError('AUTH_INVALID_SIGNATURE', 'В initData отсутствует hash');
  }
  params.delete('hash');

  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computed = createHmac('sha256', secretKey).update(dataCheckString).digest();

  const provided = Buffer.from(providedHash, 'hex');
  if (provided.length !== computed.length || !timingSafeEqual(provided, computed)) {
    throw new InitDataError('AUTH_INVALID_SIGNATURE', 'Подпись initData неверна');
  }

  const authDateRaw = params.get('auth_date');
  const authDateSeconds = Number(authDateRaw);
  if (!authDateRaw || !Number.isFinite(authDateSeconds) || authDateSeconds <= 0) {
    throw new InitDataError('AUTH_INVALID_PAYLOAD', 'В initData нет корректного auth_date');
  }

  const now = options.now ?? new Date();
  const skewSec = options.clockSkewSec ?? 300;
  const ageSec = now.getTime() / 1000 - authDateSeconds;

  if (ageSec < -skewSec) {
    throw new InitDataError('AUTH_EXPIRED', 'auth_date в будущем');
  }
  if (ageSec > options.maxAgeSec) {
    throw new InitDataError('AUTH_EXPIRED', 'initData просрочен, откройте приложение заново');
  }

  const userRaw = params.get('user');
  if (!userRaw) {
    throw new InitDataError('AUTH_INVALID_PAYLOAD', 'В initData нет пользователя');
  }

  let userJson: unknown;
  try {
    userJson = JSON.parse(userRaw);
  } catch {
    throw new InitDataError('AUTH_INVALID_PAYLOAD', 'Поле user не является JSON');
  }

  const parsedUser = telegramUserSchema.safeParse(userJson);
  if (!parsedUser.success) {
    throw new InitDataError('AUTH_INVALID_PAYLOAD', 'Поле user имеет неверный формат');
  }

  return {
    user: parsedUser.data,
    authDate: new Date(authDateSeconds * 1000),
    replayKey: createHash('sha256').update(rawInitData).digest('hex'),
    queryId: params.get('query_id'),
    startParam: params.get('start_param'),
  };
}
