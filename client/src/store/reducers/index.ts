import { combineReducers, Reducer } from 'redux';
import { PersistedSession } from '../../models/auth';
import { AuthAction, RootState } from '../types';
import { createAuthReducer } from './authReducer';

export function createRootReducer(
  initialSession: PersistedSession | null = null
): Reducer<RootState, AuthAction> {
  return combineReducers<RootState>({
    auth: createAuthReducer(initialSession)
  });
}

export const rootReducer = createRootReducer();
