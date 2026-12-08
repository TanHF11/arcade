import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  authEnabled as apiEnabled,
  createGuest,
  fetchMe,
  getToken,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type AuthActionResult,
  type AuthUser,
} from "./auth";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  enabled: boolean;
  error: string | null;
  register: (username: string, password: string) => Promise<AuthActionResult>;
  login: (username: string, password: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(apiEnabled);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!apiEnabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const hadToken = getToken() !== null;
    const current = hadToken ? await fetchMe() : null;

    if (current !== null) {
      setUser(current);
    } else if (!hadToken || getToken() === null) {
      const guest = await createGuest();
      setUser(guest?.user ?? null);
    } else {
      // 有令牌但网络失败：保留令牌，等待下次刷新。
      setUser(null);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const register = useCallback(async (username: string, password: string) => {
    const result = await registerRequest(username, password);
    if (result.ok) {
      const me = await fetchMe();
      setUser(me);
      setError(null);
    } else {
      setError(result.reason ?? null);
    }
    return result;
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const result = await loginRequest(username, password);
    if (result.ok) {
      const me = await fetchMe();
      setUser(me);
      setError(null);
    } else {
      setError(result.reason ?? null);
    }
    return result;
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    await refresh();
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      enabled: apiEnabled,
      error,
      register,
      login,
      logout,
      refresh,
    }),
    [user, loading, error, register, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === null) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
