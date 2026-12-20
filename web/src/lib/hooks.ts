"use client";

import { useCallback, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { api, ApiError } from "./api";

type ApiState<T> = { key: string | null; data: T | null; error: ApiError | null };

/** 请求一次接口；path 为 null 时不请求。reload() 重新请求，期间保留上一次的数据。 */
export function useApi<T>(path: string | null, locale?: string, scope = "") {
  const [tick, setTick] = useState(0);
  const source = path === null ? null : JSON.stringify([path, locale, scope]);
  const key = source === null ? null : source + "|" + tick;
  const [state, setState] = useState<ApiState<T>>({ key: null, data: null, error: null });

  useEffect(() => {
    if (key === null || path === null) return;
    let alive = true;
    api<T>(path, { locale })
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e: unknown) => {
        if (alive) setState({ key, data: null, error: e instanceof ApiError ? e : new ApiError(0, "NETWORK", String(e)) });
      });
    return () => {
      alive = false;
    };
  }, [key, path, locale]);

  const setData = useCallback((data: T) => setState((s) =>
    s.key === key ? { key, data, error: null } : s), [key]);
  // Keep data for an explicit refresh, never for another query or viewer.
  const sameSource = source !== null && state.key?.startsWith(source + "|");
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return {
    data: sameSource ? state.data : null,
    error: state.key === key ? state.error : null,
    loading: key !== null && state.key !== key,
    setData,
    reload,
  };
}

const subscribeNone = () => () => {};

/**
 * 读取只有浏览器里才有的值（sessionStorage、东京时间等）。
 * 服务端预渲染和水合时返回 undefined，之后返回真实值。read 必须返回字符串、数字等不可变值。
 */
export function useBrowserValue<T extends string | number | boolean | null>(read: () => T): T | undefined {
  return useSyncExternalStore(subscribeNone, read, () => undefined);
}

/** 东京时间的小时，用于问候语 */
export function tokyoHour(): number {
  return Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Tokyo" }).format(new Date())) % 24;
}

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "Asia/Tokyo" }).format(new Date(iso));
}

/** 页面间传递的临时数据（只在本次浏览中保留） */
export const scratch = {
  set(key: string, value: unknown) {
    sessionStorage.setItem(`sa.${key}`, JSON.stringify(value));
  },
  raw(key: string): string | null {
    return sessionStorage.getItem(`sa.${key}`);
  },
  get<T>(key: string): T | null {
    return parse<T>(sessionStorage.getItem(`sa.${key}`));
  },
  remove(key: string) {
    sessionStorage.removeItem(`sa.${key}`);
  },
};

export function parse<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Next Activity 隐藏路由时会保留状态。重新显示时让私密表单重新挂载。 */
export function usePrivateVisit() {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => {
    const reset = () => setVisit(n => n + 1);
    window.addEventListener("pagehide", reset);
    return () => {
      window.removeEventListener("pagehide", reset);
      reset();
    };
  }, []);
  return visit;
}
