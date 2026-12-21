"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "./api";
import type { Role, User } from "./types";

/**
 * Mock auth. Stores the signed-in user in localStorage.
 * Backend phase: store the JWT from POST /auth/login instead and load the user from GET /me.
 */
interface AuthCtx {
  user: User | null;
  ready: boolean; // false until localStorage has been read (avoid redirect flicker)
  login: (email: string, password: string) => Promise<User>;
  loginAs: (role: Role) => Promise<User>;
  logout: () => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const KEY = "aimms-user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setUser(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  const persist = (u: User | null) => {
    setUser(u);
    try {
      if (u) window.localStorage.setItem(KEY, JSON.stringify(u));
      else window.localStorage.removeItem(KEY);
    } catch {}
  };

  const login = useCallback(async (email: string, password: string) => {
    const u = await api.login(email, password);
    persist(u);
    return u;
  }, []);

  const loginAs = useCallback(async (role: Role) => {
    const u = await api.getDemoUser(role);
    persist(u);
    return u;
  }, []);

  const logout = useCallback(() => persist(null), []);

  return <Ctx.Provider value={{ user, ready, login, loginAs, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export const homeFor = (role: Role) => (role === "admin" ? "/admin" : "/dashboard");
