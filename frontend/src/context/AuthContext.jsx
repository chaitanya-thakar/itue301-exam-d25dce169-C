import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AUTH_STORAGE_KEY = 'medislot_auth';

const EMPTY_AUTH = {
  user: null,
  token: null,
  role: null,
};

function isTokenExpired(token) {
  try {
    const parts = String(token).split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function readInitialAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return EMPTY_AUTH;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.token || isTokenExpired(parsed.token)) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return EMPTY_AUTH;
    }
    return {
      user: parsed.user || null,
      token: parsed.token,
      role: parsed.role || parsed.user?.role || null,
    };
  } catch {
    return EMPTY_AUTH;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readInitialAuth);

  const login = useCallback((userData, token) => {
    const nextAuth = {
      user: userData || null,
      token: token || null,
      role: userData?.role || null,
    };
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
    setAuth(nextAuth);
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setAuth(EMPTY_AUTH);
  }, []);

  const value = useMemo(
    () => ({
      user: auth.user,
      token: auth.token,
      role: auth.role,
      login,
      logout,
    }),
    [auth.user, auth.token, auth.role, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
