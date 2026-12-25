"use client";

import { forget } from "./reuse";
import { uuid } from "./uuid";
import { countUse, isUse } from "./visits";

const CLIENT_KEY = "sa.client";
const TOKEN_KEY = "sa.token";

/** 每台设备的匿名编号：游客的每日一牌、答案之书次数按它计算 */
export function clientId(): string {
  let id = localStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = uuid();
    localStorage.setItem(CLIENT_KEY, id);
  }
  return id;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (getToken() !== token) {
    forget(true);
    sessionStorage.removeItem("sa.readingFocus");
    sessionStorage.removeItem("sa.dailyTheme");
    if (getToken()) {
      sessionStorage.removeItem("sa.journalSource");
      sessionStorage.removeItem("sa.journalDraft");
      sessionStorage.removeItem("sa.matterDraft");
    }
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith("sa.quizDraft.") || key.startsWith("sa.quizResult.") || key === "sa.talkPick" || key === "sa.communityCard") sessionStorage.removeItem(key);
    }
  }
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown; locale?: string; signal?: AbortSignal };

export async function api<T>(path: string, { method = "GET", body, locale, signal }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Client-Id": clientId() };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (locale) headers["Accept-Language"] = locale;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    // 浏览器自己不存。短时间内的复用由 reuse.ts 管，只在内存里
    cache: "no-store",
    signal,
  }).finally(() => {
    // 提交过东西，之前取的就可能过时了。没收到回应的也算，后端可能已经处理
    if (method !== "GET") forget(path.startsWith("/ops"));
  });

  const data = res.status === 204 ? undefined : await res.json().catch(() => null);
  if (getToken() !== token) throw new ApiError(409, "SESSION_CHANGED", "Session changed");
  if (!res.ok) {
    if (res.status === 401 && token) setToken(null);
    throw new ApiError(res.status, data?.code ?? "UNKNOWN", data?.message ?? res.statusText);
  }
  if (method === "POST" && isUse(path)) countUse();
  return data as T;
}

/** 带登录凭证下载文件（个人导出）：链接本身不含凭证，别人拿到也打不开 */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data?.code ?? "UNKNOWN", data?.message ?? res.statusText);
  }
  if (getToken() !== token) throw new ApiError(409, "SESSION_CHANGED", "Session changed");
  const name = /filename="?([^";]+)"?/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
