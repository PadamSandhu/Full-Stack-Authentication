import * as assert from 'assert';
import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as ReactTestUtils from 'react-dom/test-utils';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { AuthApiClient } from '../src/api/authApi';
import { App } from '../src/components/App';
import { createMemoryStorage, createTokenStorage } from '../src/services/tokenStorage';
import { createAuthStore } from '../src/store';

function buildValidJwt(): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'usr_202',
      email: 'member@example.com',
      exp: Math.floor(Date.now() / 1000) + 3600
    })
  ).toString('base64');
  return `${header}.${payload}.sig`;
}

function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 15));
}

describe('React components and requireAuth route protection', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  });

  it('redirects unauthenticated visitors from /feature to /signin', () => {
    const store = createAuthStore({
      storage: createTokenStorage(createMemoryStorage())
    });

    ReactDOM.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/feature']}>
          <App />
        </MemoryRouter>
      </Provider>,
      container
    );

    const heading = container.querySelector('h1');
    assert.ok(heading);
    assert.strictEqual(heading!.textContent, 'Sign In');
    assert.strictEqual(container.textContent!.indexOf('Protected Workspace'), -1);

    const emailInput = container.querySelector('#signin-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#signin-password') as HTMLInputElement;
    assert.strictEqual(emailInput.getAttribute('autocomplete'), 'username');
    assert.strictEqual(passwordInput.getAttribute('autocomplete'), 'current-password');
  });

  it('renders protected workspace and authenticated navigation links when signed in', () => {
    const storage = createTokenStorage(createMemoryStorage());
    storage.saveSession(buildValidJwt(), { id: 'usr_202', email: 'member@example.com' });

    const store = createAuthStore({ storage });

    ReactDOM.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/feature']}>
          <App />
        </MemoryRouter>
      </Provider>,
      container
    );

    const heading = container.querySelector('h1');
    assert.strictEqual(heading!.textContent, 'Protected Workspace');
    assert.ok(container.textContent!.indexOf('member@example.com') !== -1);
    assert.ok(container.textContent!.indexOf('Sign Out') !== -1);
  });

  it('submits Signin form, updates Redux store, and navigates to /feature', async () => {
    const api: AuthApiClient = {
      async signup() {
        throw new Error('Unexpected signup');
      },
      async signin(credentials) {
        return {
          token: buildValidJwt(),
          expiresIn: 3600,
          user: { id: 'usr_202', email: credentials.email }
        };
      },
      async getCurrentUser() {
        return { id: 'usr_202', email: 'member@example.com' };
      }
    };

    const store = createAuthStore({
      api,
      storage: createTokenStorage(createMemoryStorage())
    });

    ReactDOM.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/signin']}>
          <App />
        </MemoryRouter>
      </Provider>,
      container
    );

    const emailInput = container.querySelector('#signin-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#signin-password') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    emailInput.value = 'member@example.com';
    ReactTestUtils.Simulate.change(emailInput);
    passwordInput.value = 'ValidPass123!';
    ReactTestUtils.Simulate.change(passwordInput);
    ReactTestUtils.Simulate.submit(form);

    await flushPromises();

    assert.strictEqual(store.getState().auth.authenticated, true);
    const heading = container.querySelector('h1');
    assert.strictEqual(heading!.textContent, 'Protected Workspace');
  });

  it('displays accessible error alert on failed Signup and clears session on /signout', async () => {
    const api: AuthApiClient = {
      async signup() {
        throw new Error('Email is already in use');
      },
      async signin() {
        throw new Error('Unexpected signin');
      },
      async getCurrentUser() {
        throw new Error('Unexpected getCurrentUser');
      }
    };

    const storage = createTokenStorage(createMemoryStorage());
    const store = createAuthStore({ api, storage });

    ReactDOM.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/signup']}>
          <App />
        </MemoryRouter>
      </Provider>,
      container
    );

    const emailInput = container.querySelector('#signup-email') as HTMLInputElement;
    const passwordInput = container.querySelector('#signup-password') as HTMLInputElement;
    const form = container.querySelector('form') as HTMLFormElement;

    assert.strictEqual(passwordInput.getAttribute('autocomplete'), 'new-password');

    emailInput.value = 'taken@example.com';
    ReactTestUtils.Simulate.change(emailInput);
    passwordInput.value = 'Password1234';
    ReactTestUtils.Simulate.change(passwordInput);
    ReactTestUtils.Simulate.submit(form);

    await flushPromises();

    const alertBox = container.querySelector('[role="alert"]');
    assert.ok(alertBox);
    assert.strictEqual(alertBox!.textContent, 'Email is already in use');

    storage.saveSession(buildValidJwt(), { id: 'usr_202', email: 'member@example.com' });
    const authedStore = createAuthStore({ api, storage });

    ReactDOM.unmountComponentAtNode(container);
    ReactDOM.render(
      <Provider store={authedStore}>
        <MemoryRouter initialEntries={['/signout']}>
          <App />
        </MemoryRouter>
      </Provider>,
      container
    );

    assert.strictEqual(authedStore.getState().auth.authenticated, false);
    assert.strictEqual(storage.loadSession(), null);
  });
});
