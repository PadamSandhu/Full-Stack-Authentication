import { applyMiddleware, createStore, Store } from 'redux';
import thunk from 'redux-thunk';
import { AuthApiClient, createAuthApiClient } from '../api/authApi';
import { createTokenStorage, TokenStorage } from '../services/tokenStorage';
import { createRootReducer } from './reducers';
import { AuthAction, AuthThunkDependencies, RootState } from './types';

export interface AuthStoreOptions {
  api?: AuthApiClient;
  apiBaseUrl?: string;
  storage?: TokenStorage;
}

export function createAuthStore(options: AuthStoreOptions = {}): Store<RootState, AuthAction> {
  const storage = options.storage || createTokenStorage();
  const api = options.api || createAuthApiClient(options.apiBaseUrl);
  const initialSession = storage.loadSession();
  const rootReducer = createRootReducer(initialSession);
  const thunkMiddleware = thunk.withExtraArgument<AuthThunkDependencies>({ api, storage });

  return createStore(rootReducer, applyMiddleware(thunkMiddleware));
}

export * from './types';
export * from './actions/authActions';
export * from './reducers';
