/**
 * AuthProvider — JWT auth context for the dashboard.
 *
 * Flow:
 *   1. On mount, reads localStorage.zeal_dashboard_token.
 *      - If present, fires GET /auth/validate; on non-2xx, clears the token
 *        and flips isAuthenticated=false.
 *      - If absent, isAuthenticated starts false.
 *   2. login(name, password) posts to /auth/login, stores the returned token,
 *      flips state to true.
 *   3. logout() fires /auth/logout (fire-and-forget) and clears state.
 *
 * No refresh-token flow. On any 401 (detected inside utils/fetch.ts), kickOut()
 * wipes storage and redirects to /zeal-dashboard/login — see fetch.ts.
 *
 * The context is consumed via useAuth() hook. AppShell.tsx gates all protected
 * routes on isAuthenticated.
 */
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { ReactNode } from "react";
import Fetch from "@/utils/fetch";

interface AuthContextType {
  isAuthenticated: boolean;
  login: (name: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => !!localStorage.getItem("zeal_dashboard_token"),
  );

  useEffect(() => {
    const token = localStorage.getItem("zeal_dashboard_token");
    if (!token) return;

    Fetch("GET", "/auth/validate").then(({ ok }) => {
      if (!ok) {
        localStorage.removeItem("zeal_dashboard_token");
        setIsAuthenticated(false);
      }
    });
  }, []);

  const login = useCallback(async (name: string, password: string) => {
    const { ok, res } = await Fetch("POST", "/auth/login", {
      Name: name,
      Password: password,
    });
    if (ok && res.Success) {
      localStorage.setItem("zeal_dashboard_token", res.Data.Token.Token);
      setIsAuthenticated(true);
    } else {
      throw new Error(res.Error || "Login failed");
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await Fetch("POST", "/auth/logout");
    } finally {
      localStorage.removeItem("zeal_dashboard_token");
      setIsAuthenticated(false);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
