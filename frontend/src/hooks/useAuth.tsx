import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import { api, tokenStore } from '@/lib/api';
import type { CurrentUser } from '@/lib/types';

interface AuthContextValue {
  user: CurrentUser | null;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (data: { username: string; email: string; password: string }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Provides the authenticated user to the whole tree.
 *
 * @description The JWT lives in localStorage; the user object is just a React Query cache entry
 * (`['me']`) fetched from `/api/auth/me`. After login/logout we clear the whole cache so every
 * list refetches with the right `likedByMe` / `bookmarkedByMe` flags.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const hasToken = Boolean(tokenStore.get());

  const me = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await api.auth.me();
      } catch {
        tokenStore.clear(); // expired or revoked token
        return null;
      }
    },
    enabled: hasToken,
    staleTime: 5 * 60_000,
  });

  const afterAuth = useCallback(
    async (token: string) => {
      tokenStore.set(token);
      queryClient.clear();
      await queryClient.fetchQuery({ queryKey: ['me'], queryFn: api.auth.me });
    },
    [queryClient],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: me.data ?? null,
      isLoading: hasToken && me.isLoading,
      login: async (identifier, password) =>
        afterAuth((await api.auth.login(identifier, password)).token),
      register: async (data) => afterAuth((await api.auth.register(data)).token),
      logout: () => {
        tokenStore.clear();
        queryClient.clear();
        queryClient.setQueryData(['me'], null);
      },
    }),
    [me.data, me.isLoading, hasToken, afterAuth, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Access the auth context. Must be used under {@link AuthProvider}. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
