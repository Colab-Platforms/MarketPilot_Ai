import { create } from 'zustand';
import type { AuthContext, AuthSessionResponse, Locale } from '@marketpilot/contracts';

// The access token lives only in memory. The refresh token is an httpOnly cookie
// the browser never exposes to scripts.
interface AuthState {
  status: 'unknown' | 'authenticated' | 'anonymous';
  accessToken: string | null;
  context: AuthContext | null;
  setSession: (session: AuthSessionResponse) => void;
  setLocale: (locale: Locale) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: 'unknown',
  accessToken: null,
  context: null,
  setSession: ({ accessToken, ...context }) => set({ status: 'authenticated', accessToken, context }),
  setLocale: (locale) => set((state) => (state.context ? { context: { ...state.context, user: { ...state.context.user, locale } } } : state)),
  clear: () => set({ status: 'anonymous', accessToken: null, context: null }),
}));
