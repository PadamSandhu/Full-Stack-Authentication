import axios, { AxiosError, AxiosInstance } from 'axios';
import { AuthSuccessPayload, AuthUser, Credentials } from '../models/auth';

export interface AuthApiClient {
  signup(credentials: Credentials): Promise<AuthSuccessPayload>;
  signin(credentials: Credentials): Promise<AuthSuccessPayload>;
  getCurrentUser(token: string): Promise<AuthUser>;
}

export interface ApiRequestError extends Error {
  status?: number;
}

function resolveDefaultBaseUrl(): string {
  if (typeof process !== 'undefined' && process.env && process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL;
  }
  return 'http://localhost:3090';
}

function toApiError(error: AxiosError, fallbackMessage: string): ApiRequestError {
  let message = fallbackMessage;
  let status: number | undefined;

  if (error && error.response) {
    status = error.response.status;
    const data = error.response.data as { error?: string } | undefined;
    if (data && typeof data.error === 'string' && data.error.trim().length > 0) {
      message = data.error.trim();
    }
  }

  const wrapped: ApiRequestError = new Error(message);
  wrapped.status = status;
  return wrapped;
}

export function createAuthApiClient(baseUrl?: string, httpClient?: AxiosInstance): AuthApiClient {
  const client =
    httpClient ||
    axios.create({
      baseURL: baseUrl || resolveDefaultBaseUrl(),
      timeout: 8000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

  return {
    async signup(credentials: Credentials): Promise<AuthSuccessPayload> {
      try {
        const response = await client.post<AuthSuccessPayload>('/signup', {
          email: credentials.email.trim(),
          password: credentials.password
        });
        return response.data;
      } catch (err) {
        throw toApiError(err as AxiosError, 'Unable to create account');
      }
    },

    async signin(credentials: Credentials): Promise<AuthSuccessPayload> {
      try {
        const response = await client.post<AuthSuccessPayload>('/signin', {
          email: credentials.email.trim(),
          password: credentials.password
        });
        return response.data;
      } catch (err) {
        throw toApiError(err as AxiosError, 'Invalid email or password');
      }
    },

    async getCurrentUser(token: string): Promise<AuthUser> {
      try {
        const response = await client.get<{ user: AuthUser }>('/me', {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        return response.data.user;
      } catch (err) {
        throw toApiError(err as AxiosError, 'Session verification failed');
      }
    }
  };
}
