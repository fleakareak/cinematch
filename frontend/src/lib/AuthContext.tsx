import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, getToken, setToken } from "./api";
import type { UserProfile } from "./types";

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    const token = getToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    api.auth
      .me()
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clearSession]);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener("cinematch:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("cinematch:unauthorized", handleUnauthorized);
  }, [clearSession]);

  const adoptSession = useCallback(
    (response: { access_token: string; user: UserProfile }) => {
      setToken(response.access_token);
      setUser(response.user);
      queryClient.clear();
    },
    [queryClient],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const response = await api.auth.login(email, password);
      adoptSession(response);
    },
    [adoptSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const response = await api.auth.register(name, email, password);
      adoptSession(response);
    },
    [adoptSession],
  );

  const demoLogin = useCallback(async () => {
    const response = await api.auth.demo();
    adoptSession(response);
  }, [adoptSession]);

  const logout = useCallback(() => {
    // Revoke the server-side token before discarding it locally. The request
    // captures the current token synchronously, so clearing afterwards is safe.
    void api.auth.logout().catch(() => undefined);
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return;
    const profile = await api.auth.me();
    setUser(profile);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, login, register, demoLogin, logout, refreshUser }),
    [user, isLoading, login, register, demoLogin, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
