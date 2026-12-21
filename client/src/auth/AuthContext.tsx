import { createContext, useContext, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '../lib/api';
import type { User } from '../types';
import { useLiveEvents } from '../features/live/useLiveEvents';

interface AuthState {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  refetch: () => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { user } = await api.get<{ user: User | null }>('/auth/session');
      if (user) return user;
      // Access token may have expired: try the refresh cookie once.
      try {
        return (await api.post<{ user: User | null }>('/auth/refresh')).user;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
  useLiveEvents(data?.id);
  const value: AuthState = {
    user: data ?? null,
    loading: isLoading,
    setUser: (u) => qc.setQueryData(['me'], u),
    logout: async () => {
      await api.post('/auth/logout').catch(() => null);
      qc.clear();
      qc.setQueryData(['me'], null);
    },
    refetch: () => void refetch(),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

/** Home route for each role after sign-in. */
export const homeFor = (u: User | null) => (u?.role === 'ADMIN' ? '/admin' : u?.role === 'SELLER' ? '/seller' : '/');
