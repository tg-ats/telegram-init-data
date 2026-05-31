import { createHmac, timingSafeEqual } from 'node:crypto';

export interface TelegramUserData {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface ParsedInitData {
  user: TelegramUserData;
  authDate: number;
  hash: string;
  queryId?: string;
}

export function validateInitData(initData: string, botToken: string): boolean {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');

    if (!hash) {
      return false;
    }

    params.delete('hash');

    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    const secretKey = createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    const computedHash = createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    return timingSafeEqual(Buffer.from(computedHash), Buffer.from(hash));
  } catch {
    return false;
  }
}

export function parseInitData(
  initData: string,
  botToken: string,
  maxAgeSeconds = 86400,
): ParsedInitData {
  if (!validateInitData(initData, botToken)) {
    throw new Error('Invalid initData signature');
  }

  const params = new URLSearchParams(initData);

  const authDateStr = params.get('auth_date');
  if (!authDateStr) {
    throw new Error('Missing auth_date in initData');
  }

  const authDate = parseInt(authDateStr, 10);
  const now = Math.floor(Date.now() / 1000);

  if (now - authDate > maxAgeSeconds) {
    throw new Error('initData has expired');
  }

  const userStr = params.get('user');
  if (!userStr) {
    throw new Error('Missing user in initData');
  }

  let user: TelegramUserData;
  try {
    user = JSON.parse(userStr) as TelegramUserData;
  } catch {
    throw new Error('Invalid user JSON in initData');
  }

  if (!user.id || !user.first_name) {
    throw new Error('Incomplete user data in initData');
  }

  return {
    user,
    authDate,
    hash: params.get('hash') ?? '',
    queryId: params.get('query_id') ?? undefined,
  };
}

export function buildInitData(
  user: TelegramUserData,
  botToken: string,
  authDate?: number,
): string {
  const date = authDate ?? Math.floor(Date.now() / 1000);

  const params: Record<string, string> = {
    user: JSON.stringify(user),
    auth_date: date.toString(),
  };

  const dataCheckString = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');

  const secretKey = createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const hash = createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const searchParams = new URLSearchParams({
    ...params,
    hash,
  });

  return searchParams.toString();
}
