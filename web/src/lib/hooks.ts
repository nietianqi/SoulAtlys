"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { api, ApiError } from "./api";
import { keep, peek, take } from "./reuse";

const subscribeNone = () => () => {};

type ApiState<T> = { key: string | null; data: T | null; error: ApiError | null };

/**
 * 请求一次接口；path 为 null 时不请求。reload() 重新请求，期间保留上一次的数据。
 * 同时要同一个接口的只请求一次；哪些接口的结果可以短时间复用，写在 reuse.ts。
 */
export function useApi<T>(path: string | null, locale?: string, scope = "") {
  const [tick, setTick] = useState(0);
  const source = path === null ? null : JSON.stringify([path, locale, scope]);
  const key = source === null ? null : source + "|" + tick;
  const [state, setState] = useState<ApiState<T>>({ key: null, data: null, error: null });
  // 之前取过、还能先拿来显示的。服务端和刚接手网页时一律当作没有，和服务端给的网页保持一致
  const held = useSyncExternalStore(subscribeNone, () => (source !== null && tick === 0 ? peek(source) : null), () => null);

  useEffect(() => {
    if (key === null || path === null || source === null) return;
    let alive = true;
    const { promise, leave } = take(source, path, (signal) => api<T>(path, { locale, signal }), tick > 0);
    promise
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e: unknown) => {
        if (alive) setState({ key, data: null, error: e instanceof ApiError ? e : new ApiError(0, "NETWORK", String(e)) });
      });
    return () => {
      alive = false;
      leave();
    };
  }, [key, source, path, locale, tick]);

  const setData = useCallback((data: T) => {
    if (source !== null && path !== null) keep(source, path, data);
    setState((s) => (s.key === key ? { key, data, error: null } : s));
  }, [key, source, path]);
  // Keep data for an explicit refresh, never for another query or viewer.
  const sameSource = source !== null && state.key?.startsWith(source + "|");
  const reload = useCallback(() => setTick((n) => n + 1), []);
  return {
    data: sameSource ? state.data : ((held?.data as T | undefined) ?? null),
    error: state.key === key ? state.error : null,
    loading: key !== null && state.key !== key && !held,
    setData,
    reload,
  };
}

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

/**
 * 离开页面时执行一次。换页后旧页面只是被隐藏，状态还在；
 * “正在提交”“转动中”这类状态要在离开时复原，否则回来时按钮一直点不动。
 */
export function useOnLeave(reset: () => void) {
  const latest = useRef(reset);
  useLayoutEffect(() => {
    latest.current = reset;
  });
  useLayoutEffect(() => () => latest.current(), []);
}

/**
 * 表单的 key。没写完的内容离开再回来时还在；保存成功并调用 done 之后，离开时换一个 key，下次从空白开始。
 * 不换的话下次打开还是上一条，并且沿用同一个提交编号，新写的内容会被服务端当成重复提交丢掉。
 */
export function useFormRound(): [round: number, done: () => void] {
  const [round, setRound] = useState(0);
  const finished = useRef(false);
  useOnLeave(() => {
    if (!finished.current) return;
    finished.current = false;
    setRound((n) => n + 1);
  });
  const done = useCallback(() => {
    finished.current = true;
  }, []);
  return [round, done];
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
