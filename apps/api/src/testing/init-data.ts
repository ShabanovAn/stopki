import { createHmac } from 'node:crypto';

/**
 * Подписывает initData так же, как это делает Telegram.
 * Только для тестов и локальных скриптов: секрет бота не должен попадать в прод-код.
 */
export function signInitData(
  fields: Record<string, string>,
  botToken: string,
): string {
  const params = new URLSearchParams(fields);
  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

export function buildTelegramUser(fields: {
  id?: number;
  firstName?: string;
  lastName?: string;
  username?: string;
  languageCode?: string;
} = {}): Record<string, string> {
  return {
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: 'AAHtest-query-id',
    user: JSON.stringify({
      id: fields.id ?? 123456789,
      first_name: fields.firstName ?? 'Алексей',
      last_name: fields.lastName ?? 'Иванов',
      username: fields.username ?? 'alex',
      language_code: fields.languageCode ?? 'ru',
    }),
  };
}
