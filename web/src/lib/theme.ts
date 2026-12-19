export type AppTheme = "moon" | "night";

export const THEME_KEY = "sa.theme";

/** 在页面绘制前设置主题，避免闪烁。没有选择过时跟随系统的深浅色。 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t!=='moon'&&t!=='night'){t=matchMedia('(prefers-color-scheme: dark)').matches?'night':'moon'}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='moon'}})();`;

export function currentTheme(): AppTheme {
  return document.documentElement.dataset.theme === "night" ? "night" : "moon";
}

export function subscribeTheme(onChange: () => void) {
  window.addEventListener("sa-theme", onChange);
  return () => window.removeEventListener("sa-theme", onChange);
}

export function applyTheme(theme: AppTheme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
  window.dispatchEvent(new CustomEvent("sa-theme", { detail: theme }));
}
