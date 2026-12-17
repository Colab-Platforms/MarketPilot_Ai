import { create } from 'zustand';
import type { AuthContext, AuthSessionResponse, Locale } from '@marketpilot/contracts';
import { useCopilotStore } from '@/features/copilot/copilot-store';

// The access token lives only in memory. The refresh token is an httpOnly cookie
// the browser never exposes to scripts.
interface AuthState {
  status: 'unknown' | 'authenticated' | 'anonymous';
  accessToken: string | null;
  expiresAt: number | null;
  context: AuthContext | null;
  setSession: (session: AuthSessionResponse) => void;
  setLocale: (locale: Locale) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'unknown',
  accessToken: null,
  expiresAt: null,
  context: null,
  setSession: ({ accessToken, expiresInSeconds, ...context }) => {
    const prev = get().context;
    if (prev && (prev.user.id !== context.user.id || prev.workspace.id !== context.workspace.id)) {
      useCopilotStore.getState().reset();
    }
    set({
      status: 'authenticated',
      accessToken,
      expiresAt: Date.now() + expiresInSeconds * 1000,
      context,
    });
  },
  setLocale: (locale) => set((state) => (state.context ? { context: { ...state.context, user: { ...state.context.user, locale } } } : state)),
  clear: () => {
    useCopilotStore.getState().reset();
    set({ status: 'anonymous', accessToken: null, expiresAt: null, context: null });
  },
}));
