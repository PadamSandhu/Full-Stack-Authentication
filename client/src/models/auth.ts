export interface AuthUser {
  id: string;
  email: string;
}

export interface Credentials {
  email: string;
  password: string;
}

export interface AuthSuccessPayload {
  token: string;
  expiresIn?: number;
  user: AuthUser;
}

export interface PersistedSession {
  token: string;
  user: AuthUser | null;
}

export interface AuthState {
  token: string | null;
  user: AuthUser | null;
  authenticated: boolean;
  loading: boolean;
  errorMessage: string | null;
}
