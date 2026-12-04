import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { InitDataError, verifyInitData } from './init-data';

const BOT_TOKEN = '123456789:AAHtest_token_for_unit_tests_only_1234567';

function signInitData(fields: Record<string, string>, botToken = BOT_TOKEN): string {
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

function baseFields(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: 'AAHtest-query-id',
    user: JSON.stringify({
      id: 123456789,
      first_name: 'Алексей',
      last_name: 'Иванов',
      username: 'alex',
      language_code: 'ru',
    }),
    ...overrides,
  };
}

describe('verifyInitData', () => {
  it('принимает корректно подписанные данные и разбирает пользователя', () => {
    const raw = signInitData(baseFields());
    const result = verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 });

    expect(result.user.id).toBe(123456789);
    expect(result.user.first_name).toBe('Алексей');
    expect(result.user.username).toBe('alex');
    expect(result.queryId).toBe('AAHtest-query-id');
    expect(result.replayKey).toMatch(/^[0-9a-f]{64}$/);
  });

  it('отклоняет подделку подписи', () => {
    const raw = signInitData(baseFields());
    const tampered = raw.replace('alex', 'evil');

    expect(() => verifyInitData(tampered, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(InitDataError);
    try {
      verifyInitData(tampered, BOT_TOKEN, { maxAgeSec: 3600 });
    } catch (error) {
      expect((error as InitDataError).code).toBe('AUTH_INVALID_SIGNATURE');
    }
  });

  it('отклоняет данные, подписанные другим ботом', () => {
    const raw = signInitData(baseFields(), '999999999:OTHER_bot_token_that_is_long_enough_000');

    expect(() => verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(/Подпись/);
  });

  it('отклоняет просроченный initData', () => {
    const old = String(Math.floor(Date.now() / 1000) - 7200);
    const raw = signInitData(baseFields({ auth_date: old }));

    expect(() => verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(/просрочен/);
  });

  it('отклоняет auth_date из будущего', () => {
    const future = String(Math.floor(Date.now() / 1000) + 3600);
    const raw = signInitData(baseFields({ auth_date: future }));

    expect(() => verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(/будущем/);
  });

  it('требует hash', () => {
    const params = new URLSearchParams(baseFields());
    const raw = params.toString();

    expect(() => verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(/hash/);
  });

  it('требует пользователя', () => {
    const fields = baseFields();
    delete fields.user;
    const raw = signInitData(fields);

    expect(() => verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(/пользователя/);
  });

  it('отклоняет невалидный JSON в user', () => {
    const raw = signInitData(baseFields({ user: '{not-json' }));

    expect(() => verifyInitData(raw, BOT_TOKEN, { maxAgeSec: 3600 })).toThrowError(/JSON/);
  });

  it('отклоняет пустой initData', () => {
    try {
      verifyInitData('', BOT_TOKEN, { maxAgeSec: 3600 });
      expect.fail('должно было упасть');
    } catch (error) {
      expect((error as InitDataError).code).toBe('AUTH_MISSING_INIT_DATA');
    }
  });

  it('даёт разные replay-ключи для разных initData', () => {
    const first = verifyInitData(signInitData(baseFields()), BOT_TOKEN, { maxAgeSec: 3600 });
    const second = verifyInitData(
      signInitData({ ...baseFields(), query_id: 'another-query' }),
      BOT_TOKEN,
      { maxAgeSec: 3600 },
    );

    expect(first.replayKey).not.toBe(second.replayKey);
  });
});
