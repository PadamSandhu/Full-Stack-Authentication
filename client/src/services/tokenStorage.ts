import { AuthUser, PersistedSession } from '../models/auth';

export const TOKEN_STORAGE_KEY = 'auth_token';
export const USER_STORAGE_KEY = 'auth_user';

export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TokenStorage {
  saveSession(token: string, user: AuthUser | null): void;
  loadSession(nowMs?: number): PersistedSession | null;
  clearSession(): void;
}

export function createMemoryStorage(): StorageBackend {
  const store: { [key: string]: string } = {};
  return {
    getItem(key: string): string | null {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    setItem(key: string, value: string): void {
      store[key] = String(value);
    },
    removeItem(key: string): void {
      delete store[key];
    }
  };
}

function resolveBrowserStorage(): StorageBackend {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probeKey = '__auth_storage_probe__';
      window.localStorage.setItem(probeKey, '1');
      window.localStorage.removeItem(probeKey);
      return window.localStorage;
    }
  } catch (_err) {
    return createMemoryStorage();
  }
  return createMemoryStorage();
}

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    if (typeof window !== 'undefined' && typeof window.atob === 'function') {
      return window.atob(padded);
    }
    return Buffer.from(padded, 'base64').toString('utf8');
  } catch (_err) {
    return null;
  }
}

export function isJwtExpired(token: string, nowMs: number = Date.now()): boolean {
  if (!token || typeof token !== 'string') {
    return true;
  }
  const segments = token.split('.');
  if (segments.length !== 3 || !segments[0] || !segments[1] || !segments[2]) {
    return true;
  }
  const rawPayload = decodeBase64Url(segments[1]);
  if (!rawPayload) {
    return true;
  }
  try {
    const payload = JSON.parse(rawPayload);
    if (!payload || typeof payload !== 'object') {
      return true;
    }
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= nowMs) {
      return true;
    }
    return false;
  } catch (_err) {
    return true;
  }
}

function parseStoredUser(rawUser: string | null): AuthUser | null {
  if (!rawUser) {
    return null;
  }
  try {
    const parsed = JSON.parse(rawUser);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.id === 'string' &&
      typeof parsed.email === 'string'
    ) {
      return { id: parsed.id, email: parsed.email };
    }
    return null;
  } catch (_err) {
    return null;
  }
}

export function createTokenStorage(backend?: StorageBackend): TokenStorage {
  const storage = backend || resolveBrowserStorage();

  return {
    saveSession(token: string, user: AuthUser | null): void {
      storage.setItem(TOKEN_STORAGE_KEY, token);
      if (user) {
        storage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        storage.removeItem(USER_STORAGE_KEY);
      }
    },

    loadSession(nowMs: number = Date.now()): PersistedSession | null {
      const token = storage.getItem(TOKEN_STORAGE_KEY);
      if (!token) {
        return null;
      }
      // Purge persisted session if JWT exp claim has already elapsed
      if (isJwtExpired(token, nowMs)) {
        storage.removeItem(TOKEN_STORAGE_KEY);
        storage.removeItem(USER_STORAGE_KEY);
        return null;
      }
      const user = parseStoredUser(storage.getItem(USER_STORAGE_KEY));
      return { token, user };
    },

    clearSession(): void {
      storage.removeItem(TOKEN_STORAGE_KEY);
      storage.removeItem(USER_STORAGE_KEY);
    }
  };
}
