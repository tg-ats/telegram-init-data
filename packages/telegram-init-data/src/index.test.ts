import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildInitData,
  parseInitData,
  type TelegramUserData,
  validateInitData,
} from './index.js';

const BOT_TOKEN = '0000000000:AAFakeTokenForTestingOnly_0000000';

const TEST_USER: TelegramUserData = {
  id: 123456789,
  first_name: 'John',
  last_name: 'Doe',
  username: 'johndoe',
  language_code: 'en',
};

function makeInitData(
  user: TelegramUserData = TEST_USER,
  token: string = BOT_TOKEN,
  authDate?: number,
): string {
  return buildInitData(user, token, authDate);
}

describe('Telegram initData validation', () => {
  describe('validateInitData', () => {
    it('returns true for a valid initData string', () => {
      const initData = makeInitData();
      expect(validateInitData(initData, BOT_TOKEN)).toBe(true);
    });

    it('returns false for tampered initData', () => {
      const initData = makeInitData();
      const params = new URLSearchParams(initData);
      const hash = params.get('hash') ?? '';
      const tamperedFirstChar = hash.startsWith('0') ? '1' : '0';
      params.set('hash', `${tamperedFirstChar}${hash.slice(1)}`);
      expect(validateInitData(params.toString(), BOT_TOKEN)).toBe(false);
    });

    it('returns false for a wrong bot token', () => {
      const initData = makeInitData();
      expect(validateInitData(initData, 'wrong-bot-token')).toBe(false);
    });

    it('returns false for empty string', () => {
      expect(validateInitData('', BOT_TOKEN)).toBe(false);
    });

    it('returns false for missing hash', () => {
      const params = new URLSearchParams({
        user: JSON.stringify(TEST_USER),
        auth_date: Math.floor(Date.now() / 1000).toString(),
      });
      expect(validateInitData(params.toString(), BOT_TOKEN)).toBe(false);
    });

    it('handles special characters in user data', () => {
      const userWithSpecialChars: TelegramUserData = {
        id: 999,
        first_name: 'José',
        last_name: "O'Brien",
        username: 'jose_obrien',
      };
      const initData = makeInitData(userWithSpecialChars);
      expect(validateInitData(initData, BOT_TOKEN)).toBe(true);
    });
  });

  describe('parseInitData', () => {
    it('parses valid initData and returns structured data', () => {
      const now = Math.floor(Date.now() / 1000);
      const initData = makeInitData(TEST_USER, BOT_TOKEN, now);
      const parsed = parseInitData(initData, BOT_TOKEN);

      expect(parsed.user.id).toBe(123456789);
      expect(parsed.user.first_name).toBe('John');
      expect(parsed.authDate).toBe(now);
      expect(parsed.hash).toBeDefined();
    });

    it('throws on invalid signature', () => {
      expect(() => {
        parseInitData('hash=abc&user={}&auth_date=1', BOT_TOKEN);
      }).toThrow('Invalid initData signature');
    });

    it('throws on expired initData', () => {
      const expired = Math.floor(Date.now() / 1000) - 100000;
      const initData = makeInitData(TEST_USER, BOT_TOKEN, expired);

      expect(() => {
        parseInitData(initData, BOT_TOKEN, 86400);
      }).toThrow('initData has expired');
    });

    it('throws when user field is missing', () => {
      const authDate = Math.floor(Date.now() / 1000).toString();
      const dataCheckString = `auth_date=${authDate}`;
      const secretKey = createHmac('sha256', 'WebAppData')
        .update(BOT_TOKEN)
        .digest();
      const hash = createHmac('sha256', secretKey)
        .update(dataCheckString)
        .digest('hex');

      const initData = `auth_date=${authDate}&hash=${hash}`;

      expect(() => {
        parseInitData(initData, BOT_TOKEN);
      }).toThrow('Missing user in initData');
    });
  });

  describe('buildInitData', () => {
    it('creates initData that validates against the same token', () => {
      const initData = buildInitData(TEST_USER, BOT_TOKEN);
      expect(validateInitData(initData, BOT_TOKEN)).toBe(true);
    });

    it('uses custom auth_date when provided', () => {
      const customDate = 1700000000;
      const initData = buildInitData(TEST_USER, BOT_TOKEN, customDate);
      const params = new URLSearchParams(initData);
      expect(params.get('auth_date')).toBe(customDate.toString());
    });
  });
});
