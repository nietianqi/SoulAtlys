"use client";

import { useSyncExternalStore } from "react";
import { tokyoDate } from "./records";
import { useApi } from "./hooks";
import { useSession } from "./session";

// Background tabs may miss the timer. Recheck when a mobile browser resumes the page.
function subscribeDay(notify: () => void) {
  let timer: number;
  const schedule = () => {
    window.clearTimeout(timer);
    const midnight = Date.parse(tokyoDate() + "T00:00:00+09:00") + 86400000;
    timer = window.setTimeout(refresh, Math.max(100, midnight - Date.now() + 100));
  };
  function refresh() {
    notify();
    schedule();
  }
  schedule();
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", refresh);
    window.removeEventListener("pageshow", refresh);
  };
}

export function useDayApi<T>(path: string | null, locale: string) {
  const day = useSyncExternalStore(subscribeDay, () => tokyoDate(), () => "");
  const { ready, user } = useSession();
  const result = useApi<T>(ready && day ? path : null, locale, day + ":" + (user?.id ?? "guest"));
  return { ...result, loading: result.loading || (path !== null && (!ready || !day)) };
}
