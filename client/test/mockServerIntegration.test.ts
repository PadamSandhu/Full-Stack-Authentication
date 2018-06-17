import * as assert from 'assert';
import { Server } from 'http';
import { AddressInfo } from 'net';
import { createMemoryStorage, createTokenStorage } from '../src/services/tokenStorage';
import { createAuthStore, fetchCurrentUser, signin, signout, signup } from '../src/store';

const { createMockAuthServer } = require('../mock-server/server');

function startEphemeralMockServer(options: Record<string, any> = {}): Promise<{
  server: Server;
  baseUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const server: Server = createMockAuthServer(options);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo;
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${address.port}`
      });
    });
    server.on('error', reject);
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

describe('Client integration against offline mock auth API server', () => {
  it('authenticates seeded user, registers new user, verifies /me, and rejects duplicates', async () => {
    const { server, baseUrl } = await startEphemeralMockServer();
    try {
      const storage = createTokenStorage(createMemoryStorage());
      const store = createAuthStore({ apiBaseUrl: baseUrl, storage });

      const seedLoginOk = await (store.dispatch as any)(
        signin({ email: 'demo@example.com', password: 'DemoPass123!' })
      );
      assert.strictEqual(seedLoginOk, true);
      assert.strictEqual(store.getState().auth.authenticated, true);
      assert.strictEqual(store.getState().auth.user!.email, 'demo@example.com');

      (store.dispatch as any)(signout());
      assert.strictEqual(store.getState().auth.authenticated, false);

      const signupOk = await (store.dispatch as any)(
        signup({ email: 'NewDev@Example.com', password: 'SecurePassword99' })
      );
      assert.strictEqual(signupOk, true);
      assert.strictEqual(store.getState().auth.user!.email, 'newdev@example.com');

      const meOk = await (store.dispatch as any)(fetchCurrentUser());
      assert.strictEqual(meOk, true);
      assert.strictEqual(store.getState().auth.user!.email, 'newdev@example.com');

      const dupOk = await (store.dispatch as any)(
        signup({ email: 'newdev@example.com', password: 'AnotherPassword99' })
      );
      assert.strictEqual(dupOk, false);
      assert.strictEqual(store.getState().auth.errorMessage, 'Email is already in use');

      const wrongPassOk = await (store.dispatch as any)(
        signin({ email: 'newdev@example.com', password: 'WrongPassword00' })
      );
      assert.strictEqual(wrongPassOk, false);
      assert.strictEqual(store.getState().auth.errorMessage, 'Invalid email or password');
    } finally {
      await closeServer(server);
    }
  });

  it('evicts client session when server rejects an expired token on /me', async () => {
    const { server, baseUrl } = await startEphemeralMockServer({ tokenTtlSeconds: -10 });
    try {
      const storage = createTokenStorage(createMemoryStorage());
      const store = createAuthStore({ apiBaseUrl: baseUrl, storage });

      const loginOk = await (store.dispatch as any)(
        signin({ email: 'demo@example.com', password: 'DemoPass123!' })
      );
      assert.strictEqual(loginOk, true);

      const meOk = await (store.dispatch as any)(fetchCurrentUser());
      assert.strictEqual(meOk, false);
      assert.strictEqual(store.getState().auth.authenticated, false);
      assert.strictEqual(store.getState().auth.token, null);
    } finally {
      await closeServer(server);
    }
  });
});
