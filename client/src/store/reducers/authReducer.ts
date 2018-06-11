import { AuthState, PersistedSession } from '../../models/auth';
import {
  AUTH_CLEAR_ERROR,
  AUTH_ERROR,
  AUTH_REQUEST,
  AUTH_SIGNOUT,
  AUTH_SUCCESS,
  AUTH_USER_LOADED,
  AuthAction
} from '../types';

export function buildInitialAuthState(session: PersistedSession | null = null): AuthState {
  if (session && session.token) {
    return {
      token: session.token,
      user: session.user,
      authenticated: true,
      loading: false,
      errorMessage: null
    };
  }
  return {
    token: null,
    user: null,
    authenticated: false,
    loading: false,
    errorMessage: null
  };
}

export function createAuthReducer(initialSession: PersistedSession | null = null) {
  const initialState = buildInitialAuthState(initialSession);

  return function authReducer(
    state: AuthState = initialState,
    action: AuthAction
  ): AuthState {
    switch (action.type) {
      case AUTH_REQUEST:
        return {
          ...state,
          loading: true,
          errorMessage: null
        };
      case AUTH_SUCCESS:
        return {
          token: action.payload.token,
          user: action.payload.user,
          authenticated: true,
          loading: false,
          errorMessage: null
        };
      case AUTH_USER_LOADED:
        return {
          ...state,
          user: action.payload,
          authenticated: true,
          errorMessage: null
        };
      case AUTH_ERROR:
        return {
          ...state,
          loading: false,
          errorMessage: action.payload
        };
      case AUTH_SIGNOUT:
        return {
          token: null,
          user: null,
          authenticated: false,
          loading: false,
          errorMessage: null
        };
      case AUTH_CLEAR_ERROR:
        return {
          ...state,
          errorMessage: null
        };
      default:
        return state;
    }
  };
}

export const authReducer = createAuthReducer();
