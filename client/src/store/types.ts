import { ThunkAction, ThunkDispatch } from 'redux-thunk';
import { AuthApiClient } from '../api/authApi';
import { AuthState, AuthUser } from '../models/auth';
import { TokenStorage } from '../services/tokenStorage';

export const AUTH_REQUEST = 'auth/AUTH_REQUEST';
export const AUTH_SUCCESS = 'auth/AUTH_SUCCESS';
export const AUTH_USER_LOADED = 'auth/AUTH_USER_LOADED';
export const AUTH_ERROR = 'auth/AUTH_ERROR';
export const AUTH_SIGNOUT = 'auth/AUTH_SIGNOUT';
export const AUTH_CLEAR_ERROR = 'auth/AUTH_CLEAR_ERROR';

export interface AuthRequestAction {
  type: typeof AUTH_REQUEST;
}

export interface AuthSuccessAction {
  type: typeof AUTH_SUCCESS;
  payload: {
    token: string;
    user: AuthUser;
  };
}

export interface AuthUserLoadedAction {
  type: typeof AUTH_USER_LOADED;
  payload: AuthUser;
}

export interface AuthErrorAction {
  type: typeof AUTH_ERROR;
  payload: string;
}

export interface AuthSignoutAction {
  type: typeof AUTH_SIGNOUT;
}

export interface AuthClearErrorAction {
  type: typeof AUTH_CLEAR_ERROR;
}

export type AuthAction =
  | AuthRequestAction
  | AuthSuccessAction
  | AuthUserLoadedAction
  | AuthErrorAction
  | AuthSignoutAction
  | AuthClearErrorAction;

export interface RootState {
  auth: AuthState;
}

export interface AuthThunkDependencies {
  api: AuthApiClient;
  storage: TokenStorage;
}

export type AuthThunk<R = Promise<boolean>> = ThunkAction<
  R,
  RootState,
  AuthThunkDependencies,
  AuthAction
>;

export type AppDispatch = ThunkDispatch<RootState, AuthThunkDependencies, AuthAction>;
