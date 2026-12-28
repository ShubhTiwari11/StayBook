import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AuthContext } from '../hooks/useAuth';
import { TOKEN_KEY, UNAUTHORIZED_EVENT } from '../api/client';
import * as authApi from '../api/auth';
import { restoreSession } from '../utils/authSession';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(Boolean(token));

  useEffect(() => {
    let cancelled = false;

    async function loadUser() {
      if (!token) {
        setInitializing(false);
        return;
      }

      try {
        const result = await restoreSession({
          getMe: authApi.getMe,
          isCancelled: () => cancelled,
        });

        if (result.status === 'authenticated') {
          setUser(result.user);
        } else if (result.status === 'clear') {
          setUser(null);
          setToken(null);
          localStorage.removeItem(TOKEN_KEY);
        }
      } finally {
        if (!cancelled) setInitializing(false);
      }
    }

    loadUser();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      setToken(null);
      toast.error('Your session expired. Please sign in again.');
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () =>
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    await authApi.register(payload);
    const data = await authApi.login({
      email: payload.email,
      password: payload.password,
    });
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      initializing,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [user, token, initializing, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
