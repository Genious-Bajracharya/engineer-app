'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api, setToken, getToken, initStorage } from './api';
import type { Subscription, User } from './types';

interface AuthState {
  user: User | null;
  subscription: Subscription | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async () => {
    const resp = await api.get('/api/auth/me');
    setUser(resp.data.user);
    setSubscription(resp.data.subscription);
  }, []);

  // hydrate from existing token (if any) — happens on app load
  useEffect(() => {
    (async () => {
      // Restore persisted token (sessionStorage in browser, safeStorage in Electron)
      await initStorage();
      const token = getToken();
      if (!token) {
        // attempt silent refresh in case we have a cookie but no access token yet
        try {
          const r = await api.post('/api/auth/refresh');
          if (r.data?.accessToken) {
            setToken(r.data.accessToken);
            await fetchMe();
          }
        } catch {
          // not logged in
        }
        setLoading(false);
        return;
      }

      try {
        await fetchMe();
      } catch {
        setToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [fetchMe]);

  const login = useCallback(
    async (email: string, password: string) => {
      const resp = await api.post('/api/auth/login', { email, password });
      setToken(resp.data.accessToken);
      await fetchMe();
    },
    [fetchMe]
  );

  const register = useCallback(
    async (email: string, password: string, name?: string) => {
      await api.post('/api/auth/register', { email, password, name });
      // auto-login after register
      const resp = await api.post('/api/auth/login', { email, password });
      setToken(resp.data.accessToken);
      await fetchMe();
    },
    [fetchMe]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setSubscription(null);
  }, []);

  const refresh = useCallback(async () => {
    await fetchMe();
  }, [fetchMe]);

  const value = useMemo<AuthState>(
    () => ({ user, subscription, loading, login, register, logout, refresh }),
    [user, subscription, loading, login, register, logout, refresh]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
