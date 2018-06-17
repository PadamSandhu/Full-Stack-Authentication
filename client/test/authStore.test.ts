import * as assert from 'assert';
import { ApiRequestError, AuthApiClient } from '../src/api/authApi';
import {
  createMemoryStorage,
  createTokenStorage,
  isJwtExpired,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY
} from '../src/services/tokenStorage';
import {
  clearAuthError,
  createAuthStore,
  fetchCurrentUser,
  signin,
  signout,
  signup
} from '../src/store';

function buildFakeJwt(expOffsetSeconds: number): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'usr_101',
      email: 'alice@example.com',
      exp: Math.floor(Date.now() / 1000) + expOffsetSeconds
    })
  ).toString('base64');
  return `${header}.${payload}.signature`;
}

function buildStubApi(overrides: Partial<AuthApiClient> = {}): AuthApiClient {
  return {
    async signup(credentials) {
      return {
        token: buildFakeJwt(3600),
        expiresIn: 3600,
        user: { id: 'usr_101', email: credentials.email.trim().toLowerCase() }
      };
    },
    async signin(credentials) {
      return {
        token: buildFakeJwt(3600),
        expiresIn: 3600,
        user: { id: 'usr_101', email: credentials.email.trim().toLowerCase() }
      };
    },
    async getCurrentUser() {
      return { id: 'usr_101', email: 'alice@example.com' };
    },
    ...overrides
  };
}

describe('Token storage persistence and expiry validation', () => {
  it('persists and reloads a valid JWT session', () => {
    const backend = createMemoryStorage();
    const storage = createTokenStorage(backend);
    const token = buildFakeJwt(3600);

    storage.saveSession(token, { id: 'usr_101', email: 'alice@example.com' });

    const loaded = storage.loadSession();
    assert.ok(loaded);
    assert.strictEqual(loaded!.token, token);
    assert.deepStrictEqual(loaded!.user, { id: 'usr_101', email: 'alice@example.com' });
  });

  it('purges expired or malformed tokens on loadSession', () => {
    const backend = createMemoryStorage();
    const storage = createTokenStorage(backend);
    const expiredToken = buildFakeJwt(-30);

    assert.strictEqual(isJwtExpired(expiredToken), true);
    assert.strictEqual(isJwtExpired('not-a-jwt'), true);

    storage.saveSession(expiredToken, { id: 'usr_101', email: 'alice@example.com' });
    assert.strictEqual(storage.loadSession(), null);
    assert.strictEqual(backend.getItem(TOKEN_STORAGE_KEY), null);
    assert.strictEqual(backend.getItem(USER_STORAGE_KEY), null);
  });
});

describe('Redux authentication store transitions', () => {
  it('hydrates initial authenticated state when a valid token exists in storage', () => {
    const storage = createTokenStorage(createMemoryStorage());
    const token = buildFakeJwt(3600);
    storage.saveSession(token, { id: 'usr_101', email: 'alice@example.com' });

    const store = createAuthStore({ api: buildStubApi(), storage });
    const state = store.getState().auth;

    assert.strictEqual(state.authenticated, true);
    assert.strictEqual(state.token, token);
    assert.deepStrictEqual(state.user, { id: 'usr_101', email: 'alice@example.com' });
  });

  it('blocks invalid signup and signin inputs before making network requests', async () => {
    let networkCalls = 0;
    const api = buildStubApi({
      async signup() {
        networkCalls += 1;
        throw new Error('Should not be called');
      },
      async signin() {
        networkCalls += 1;
        throw new Error('Should not be called');
      }
    });
    const store = createAuthStore({
      api,
      storage: createTokenStorage(createMemoryStorage())
    });

    const badEmailResult = await (store.dispatch as any)(
      signup({ email: 'invalid-email', password: 'StrongPassword1' })
    );
    assert.strictEqual(badEmailResult, false);
    assert.strictEqual(store.getState().auth.errorMessage, 'Enter a valid email address');

    const shortPassResult = await (store.dispatch as any)(
      signup({ email: 'alice@example.com', password: 'short' })
    );
    assert.strictEqual(shortPassResult, false);
    assert.strictEqual(
      store.getState().auth.errorMessage,
      'Password must be at least 8 characters'
    );

    const emptySigninResult = await (store.dispatch as any)(
      signin({ email: '', password: '' })
    );
    assert.strictEqual(emptySigninResult, false);
    assert.strictEqual(networkCalls, 0);
  });

  it('transitions state across signup, error recovery, and signout', async () => {
    const backend = createMemoryStorage();
    const storage = createTokenStorage(backend);
    const store = createAuthStore({ api: buildStubApi(), storage });

    let callbackInvoked = false;
    const ok = await (store.dispatch as any)(
      signup({ email: 'Alice@Example.com', password: 'StrongPassword1' }, () => {
        callbackInvoked = true;
      })
    );

    assert.strictEqual(ok, true);
    assert.strictEqual(callbackInvoked, true);
    assert.strictEqual(store.getState().auth.authenticated, true);
    assert.strictEqual(store.getState().auth.user!.email, 'alice@example.com');
    assert.ok(backend.getItem(TOKEN_STORAGE_KEY));

    (store.dispatch as any)(signout());
    assert.strictEqual(store.getState().auth.authenticated, false);
    assert.strictEqual(store.getState().auth.token, null);
    assert.strictEqual(backend.getItem(TOKEN_STORAGE_KEY), null);
  });

  it('clears session automatically if fetchCurrentUser receives HTTP 401', async () => {
    const backend = createMemoryStorage();
    const storage = createTokenStorage(backend);
    storage.saveSession(buildFakeJwt(3600), null);

    const api = buildStubApi({
      async getCurrentUser() {
        const err: ApiRequestError = new Error('Authentication token has expired');
        err.status = 401;
        throw err;
      }
    });

    const store = createAuthStore({ api, storage });
    assert.strictEqual(store.getState().auth.authenticated, true);

    const refreshed = await (store.dispatch as any)(fetchCurrentUser());
    assert.strictEqual(refreshed, false);
    assert.strictEqual(store.getState().auth.authenticated, false);
    assert.strictEqual(backend.getItem(TOKEN_STORAGE_KEY), null);

    store.dispatch(clearAuthError());
    assert.strictEqual(store.getState().auth.errorMessage, null);
  });
});
