const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_DATA_KEY = 'user_data';
const SESSION_EXPIRES_AT_KEY = 'session_expires_at';
const REMEMBER_ME_KEY = 'auth_remember_me';
export const LAST_ACTIVITY_KEY = 'auth_last_activity';

const AUTH_KEYS = [
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_DATA_KEY,
  SESSION_EXPIRES_AT_KEY,
  REMEMBER_ME_KEY,
];

export type AuthBroadcastEvent =
  | { type: 'logout'; reason?: 'manual' | 'timeout' | 'expired' }
  | { type: 'activity'; timestamp: number }
  | { type: 'login' };

const AUTH_CHANNEL_NAME = 'jementore_auth_channel';

export const createAuthChannel = (): BroadcastChannel | null => {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  return new BroadcastChannel(AUTH_CHANNEL_NAME);
};

export const broadcastAuthEvent = (event: AuthBroadcastEvent): void => {
  const channel = createAuthChannel();
  if (!channel) return;
  try {
    channel.postMessage(event);
  } finally {
    channel.close();
  }
};

export const decodeJwtExpMs = (token: string | null, claim: 'session_max_exp' | 'exp' = 'exp'): number | null => {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    const val = payload?.[claim] ?? payload?.exp;
    return typeof val === 'number' ? val * 1000 : null;
  } catch {
    return null;
  }
};

const getSessionStorage = (): Storage | null =>
  typeof window !== 'undefined' ? window.sessionStorage : null;

const getLocalStorage = (): Storage | null =>
  typeof window !== 'undefined' ? window.localStorage : null;

const getActiveStorage = (): Storage | null => {
  const ss = getSessionStorage();
  const ls = getLocalStorage();
  if (ss && (ss.getItem(ACCESS_TOKEN_KEY) || ss.getItem(REFRESH_TOKEN_KEY))) {
    return ss;
  }
  if (ls && (ls.getItem(ACCESS_TOKEN_KEY) || ls.getItem(REFRESH_TOKEN_KEY))) {
    return ls;
  }
  return ss;
};

export const getAccessToken = (): string | null => {
  const ss = getSessionStorage();
  const ls = getLocalStorage();
  return ss?.getItem(ACCESS_TOKEN_KEY) || ls?.getItem(ACCESS_TOKEN_KEY) || null;
};

export const getRefreshToken = (): string | null => {
  const ss = getSessionStorage();
  const ls = getLocalStorage();
  return ss?.getItem(REFRESH_TOKEN_KEY) || ls?.getItem(REFRESH_TOKEN_KEY) || null;
};

export const getUserData = <T>(): T | null => {
  const ss = getSessionStorage();
  const ls = getLocalStorage();
  const raw = ss?.getItem(USER_DATA_KEY) || ls?.getItem(USER_DATA_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const getSessionExpiresAt = (): number | null => {
  const ss = getSessionStorage();
  const ls = getLocalStorage();
  const raw = ss?.getItem(SESSION_EXPIRES_AT_KEY) || ls?.getItem(SESSION_EXPIRES_AT_KEY);
  if (raw) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const refresh = getRefreshToken();
  return decodeJwtExpMs(refresh, 'session_max_exp');
};

export const isRememberMeSession = (): boolean => {
  const ls = getLocalStorage();
  return ls?.getItem(REMEMBER_ME_KEY) === 'true';
};

export const getLastActivityAt = (): number | null => {
  const ls = getLocalStorage();
  const raw = ls?.getItem(LAST_ACTIVITY_KEY);
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const touchLastActivity = (timestamp = Date.now()): void => {
  const ls = getLocalStorage();
  ls?.setItem(LAST_ACTIVITY_KEY, String(timestamp));
};

export const clearAuthSession = (): void => {
  const ss = getSessionStorage();
  const ls = getLocalStorage();
  for (const key of AUTH_KEYS) {
    ss?.removeItem(key);
    ls?.removeItem(key);
  }
  ls?.removeItem(LAST_ACTIVITY_KEY);
};

export interface AuthSessionPayload<TUser = unknown> {
  access: string;
  refresh: string;
  user: TUser;
  remember_me?: boolean;
  session_expires_at?: number;
}

export const saveAuthSession = <TUser>(
  data: AuthSessionPayload<TUser>,
  rememberMeOverride?: boolean
): void => {
  const remember =
    typeof rememberMeOverride === 'boolean'
      ? rememberMeOverride
      : Boolean(data.remember_me);

  clearAuthSession();

  const target = remember ? getLocalStorage() : getSessionStorage();
  if (!target) return;

  const expiresAt =
    data.session_expires_at ??
    decodeJwtExpMs(data.refresh, 'session_max_exp') ??
    Date.now() + (remember ? 7 * 24 : 24) * 60 * 60 * 1000;

  target.setItem(ACCESS_TOKEN_KEY, data.access);
  target.setItem(REFRESH_TOKEN_KEY, data.refresh);
  target.setItem(USER_DATA_KEY, JSON.stringify(data.user));
  target.setItem(SESSION_EXPIRES_AT_KEY, String(expiresAt));
  target.setItem(REMEMBER_ME_KEY, String(remember));
  touchLastActivity(Date.now());
};

export const updateTokens = (
  access: string,
  refresh?: string,
  sessionExpiresAt?: number
): void => {
  const target = getActiveStorage();
  if (!target) return;
  target.setItem(ACCESS_TOKEN_KEY, access);
  if (refresh) {
    target.setItem(REFRESH_TOKEN_KEY, refresh);
  }
  if (sessionExpiresAt) {
    target.setItem(SESSION_EXPIRES_AT_KEY, String(sessionExpiresAt));
  }
};

export const updateStoredUser = (user: unknown): void => {
  const target = getActiveStorage();
  if (!target) return;
  target.setItem(USER_DATA_KEY, JSON.stringify(user));
};
