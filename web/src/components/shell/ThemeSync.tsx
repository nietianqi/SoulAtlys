"use client";

import { useLayoutEffect } from "react";
import { THEME_KEY } from "@/lib/theme";

/**
 * 首次加载由 head 里的脚本在绘制前设置主题；
 * 切换语言时根布局在浏览器里重新渲染，那段脚本不会再执行，这里补上。
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    const saved = localStorage.getItem(THEME_KEY);
    const theme =
      saved === "moon" || saved === "night" ? saved : matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "moon";
    if (document.documentElement.dataset.theme !== theme) document.documentElement.dataset.theme = theme;
  }, []);
  return null;
}
