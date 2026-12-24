import { useSyncExternalStore } from "react";

const query = "(prefers-reduced-motion: reduce)";
const watch = (changed: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener("change", changed);
  return () => list.removeEventListener("change", changed);
};

/** 用户在系统里选了减少动态效果。只为这一句去引入 motion 不划算，它有 40 多 KB */
export const useReducedMotion = () => useSyncExternalStore(watch, () => window.matchMedia(query).matches, () => false);
