"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, getToken, setToken } from "./api";
import { guestResults, keepResults } from "./guestQuiz";
import type { User } from "./types";
import { savedLocale } from "./usualLocale";
import { countVisit } from "./visits";

type Session = {
  user: User | null;
  ready: boolean;
  /** 会先把这次浏览里做完的测评存进账号，存完才算登录好 */
  signIn: (token: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  // 等页面先画出来再算，不和正文抢网络
  useEffect(() => {
    const timer = setTimeout(countVisit, 1000);
    return () => clearTimeout(timer);
  }, []);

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

  const signIn = useCallback(async (token: string, next: User) => {
    // 换凭证时会清空标签页里的测评结果，所以要先取出来
    const done = getToken() ? [] : guestResults();
    setToken(token);
    await keepResults(done);
    setReady(true);
    setUser(next);
    // 在这个浏览器里选过语言的，登录后存进账号。没存上不影响登录
    const chosen = savedLocale();
    if (chosen && chosen !== next.locale) void api("/me/locale", { method: "PUT", body: { locale: chosen } }).catch(() => undefined);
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
