import type { AuthResponse, AuthUser } from '@mockforge/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { apiFetch } from './api';

const TOKEN_STORAGE_KEY = 'mockforge.token';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  /** True while a stored token is being validated on first load. */
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(token !== null);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    let cancelled = false;
    apiFetch<{ user: AuthUser }>('/api/me', { token })
      .then((response) => {
        if (!cancelled) setUser(response.user);
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const applyAuth = useCallback((response: AuthResponse) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    setIsLoading(false);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      applyAuth(
        await apiFetch<AuthResponse>('/api/auth/login', {
          method: 'POST',
          body: { email, password },
        }),
      );
    },
    [applyAuth],
  );

  const register = useCallback(
    async (email: string, password: string) => {
      applyAuth(
        await apiFetch<AuthResponse>('/api/auth/register', {
          method: 'POST',
          body: { email, password },
        }),
      );
    },
    [applyAuth],
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, isLoading, login, register, logout }),
    [user, token, isLoading, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
