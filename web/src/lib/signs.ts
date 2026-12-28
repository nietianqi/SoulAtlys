import type { Locale } from "../i18n/config.ts";
import { stars } from "../i18n/stars.ts";
import { SIGN_GLYPHS, SIGN_SLUGS } from "./zodiac.ts";

/** 选星座用的名单。随网页一起给，不用等接口，打开时下面的内容不会往下跳。和服务端一致，由 zodiac.test.ts 核对 */
export const signList = (locale: Locale) => SIGN_SLUGS.map((slug, i) => ({ code: slug.toUpperCase(), name: stars[locale].signs[i], glyph: SIGN_GLYPHS[i] }));
