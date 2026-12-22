"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as api from "./api";
import type { Role, User } from "./types";

/**
 * Session state for the browser. The real session is an httpOnly cookie set by
 * /api/auth/login; on load we ask /api/me who is signed in.
 */
interface AuthCtx {
  user: User | null;
  ready: boolean; // false until /api/me has answered (avoids redirect flicker)
  login: (email: string, password: string) => Promise<User>;
  loginAs: (role: Role) => Promise<User>;
  signup: (input: api.SignupInput) => Promise<User>;
  /** Re-read the signed-in user (e.g. after setting a password). */
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    api.getMe().then((u) => {
      if (!alive) return;
      setUser(u);
      setReady(true);
    });
    // Session expired or account removed mid-use: drop to signed-out (AppShell redirects to /login).
    api.setUnauthorizedHandler(() => setUser(null));
    return () => {
      alive = false;
      api.setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const u = await api.login(email, password);
    setUser(u);
    return u;
  }, []);

  const loginAs = useCallback(async (role: Role) => {
    const u = await api.getDemoUser(role);
    setUser(u);
    return u;
  }, []);

  const signup = useCallback(async (input: api.SignupInput) => {
    const u = await api.signup(input);
    setUser(u);
    return u;
  }, []);

  const refresh = useCallback(async () => {
    setUser(await api.getMe());
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => {});
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, ready, login, loginAs, signup, refresh, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export const homeFor = (role: Role) => (role === "admin" ? "/admin" : "/dashboard");

/** Dev "Continue as…" logins and data reset: shown in development, or with NEXT_PUBLIC_DEMO=1. */
export const DEMO_MODE = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO === "1";
