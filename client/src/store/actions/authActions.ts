import { ApiRequestError } from '../../api/authApi';
import { Credentials } from '../../models/auth';
import {
  AUTH_CLEAR_ERROR,
  AUTH_ERROR,
  AUTH_REQUEST,
  AUTH_SIGNOUT,
  AUTH_SUCCESS,
  AUTH_USER_LOADED,
  AuthClearErrorAction,
  AuthErrorAction,
  AuthThunk
} from '../types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_SIGNUP_PASSWORD_LENGTH = 8;

export function validateCredentials(
  credentials: Credentials,
  requireStrongPassword: boolean
): string | null {
  const email = typeof credentials.email === 'string' ? credentials.email.trim() : '';
  const password = typeof credentials.password === 'string' ? credentials.password : '';

  if (!email || !password) {
    return 'Email and password are required';
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return 'Enter a valid email address';
  }

  if (requireStrongPassword && password.length < MIN_SIGNUP_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_SIGNUP_PASSWORD_LENGTH} characters`;
  }

  return null;
}

export function authError(message: string): AuthErrorAction {
  return {
    type: AUTH_ERROR,
    payload: message
  };
}

export function clearAuthError(): AuthClearErrorAction {
  return {
    type: AUTH_CLEAR_ERROR
  };
}

export function signup(credentials: Credentials, onSuccess?: () => void): AuthThunk {
  return async (dispatch, _getState, { api, storage }) => {
    const validationError = validateCredentials(credentials, true);
    if (validationError) {
      dispatch(authError(validationError));
      return false;
    }

    dispatch({ type: AUTH_REQUEST });
    try {
      const result = await api.signup(credentials);
      storage.saveSession(result.token, result.user);
      dispatch({
        type: AUTH_SUCCESS,
        payload: {
          token: result.token,
          user: result.user
        }
      });
      if (onSuccess) {
        onSuccess();
      }
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create account';
      dispatch(authError(message));
      return false;
    }
  };
}

export function signin(credentials: Credentials, onSuccess?: () => void): AuthThunk {
  return async (dispatch, _getState, { api, storage }) => {
    const validationError = validateCredentials(credentials, false);
    if (validationError) {
      dispatch(authError(validationError));
      return false;
    }

    dispatch({ type: AUTH_REQUEST });
    try {
      const result = await api.signin(credentials);
      storage.saveSession(result.token, result.user);
      dispatch({
        type: AUTH_SUCCESS,
        payload: {
          token: result.token,
          user: result.user
        }
      });
      if (onSuccess) {
        onSuccess();
      }
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid email or password';
      dispatch(authError(message));
      return false;
    }
  };
}

export function fetchCurrentUser(): AuthThunk {
  return async (dispatch, getState, { api, storage }) => {
    const token = getState().auth.token;
    if (!token) {
      return false;
    }

    try {
      const user = await api.getCurrentUser(token);
      storage.saveSession(token, user);
      dispatch({
        type: AUTH_USER_LOADED,
        payload: user
      });
      return true;
    } catch (err) {
      const apiError = err as ApiRequestError;
      if (apiError && apiError.status === 401) {
        storage.clearSession();
        dispatch({ type: AUTH_SIGNOUT });
      }
      return false;
    }
  };
}

export function signout(): AuthThunk<void> {
  return (dispatch, _getState, { storage }) => {
    storage.clearSession();
    dispatch({ type: AUTH_SIGNOUT });
  };
}
