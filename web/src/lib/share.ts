"use client";

/** 把链接复制到剪贴板。被浏览器拦住时，把链接放进输入框让人自己复制，返回 false */
export async function copyLink(url: string, label: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    window.prompt(label, url);
    return false;
  }
}

/** 打开手机自带的分享面板；没有面板或打不开时改为复制链接。返回有没有复制 */
export async function shareLink(text: string, url: string, label: string): Promise<boolean> {
  if (!navigator.share) return copyLink(url, label);
  try {
    await navigator.share({ text, url });
    return false;
  } catch (e) {
    return (e as Error).name === "AbortError" ? false : copyLink(url, label);
  }
}
