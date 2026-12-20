"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, getToken, setToken } from "./api";
import type { User } from "./types";

type Session = {
  user: User | null;
  ready: boolean;
  signIn: (token: string, user: User) => void;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const initial = getToken();
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage || (event.key !== "sa.token" && event.key !== null)) return;
      for (const key of Object.keys(sessionStorage)) if (key.startsWith("sa.")) sessionStorage.removeItem(key);
      window.location.reload();
    };
    window.addEventListener("storage", sync);
    const load = getToken()
      ? api<{ user: User }>("/auth/me").then((r) => r.user).catch(() => null)
      : Promise.resolve(null);
    load.then((u) => {
      if (!alive || (getToken() && getToken() !== initial)) return;
      setUser(u);
      setReady(true);
    });
    return () => {
      window.removeEventListener("storage", sync);
      alive = false;
    };
  }, []);

  const signIn = useCallback((token: string, next: User) => {
    setToken(token);
    setReady(true);
    setUser(next);
  }, []);

  const signOut = useCallback(async () => {
    const previous = getToken();
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    if (getToken() && getToken() !== previous) return;
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, signIn, signOut }), [user, ready, signIn, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside SessionProvider");
  return ctx;
}
