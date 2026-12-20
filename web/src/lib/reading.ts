import type { ThemeKey } from "./types";

export function readingTheme(value: unknown):ThemeKey|null {
  return value==="LOVE"||value==="PEOPLE"||value==="WORK"||value==="SELF" ? value : null;
}

export function readingAngle(value: unknown, date:string, code:string, theme:ThemeKey|null) {
  if(!value || typeof value!=="object" || !("date" in value) || !("code" in value) || !("theme" in value) || !("angle" in value)) return null;
  if(value.date!==date || value.code!==code || value.theme!==theme) return null;
  const a=value.angle;
  return a===0||a===1||a===2 ? a : null;
}
