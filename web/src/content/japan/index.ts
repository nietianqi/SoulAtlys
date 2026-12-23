import type { Locale } from "@/i18n/config";
import { scenes as en } from "./en";
import { scenes as ja } from "./ja";
import { scenes as ko } from "./ko";
import { scenes as zh } from "./zh-Hans";

/** 在日生活的一个情境。say 是可以直接用的日语，means 是它的意思（日语版没有） */
export type JapanScene = { title: string; look: string; act: string; say: string; means?: string };

/** 只在服务端页面里用，四种语言的正文不会一起发到浏览器 */
export const japan: Record<Locale, JapanScene[]> = { "zh-Hans": zh, ja, en, ko };
