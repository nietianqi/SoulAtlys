"use client";

import { Missing } from "@/components/shell/Missing";
import { useI18n } from "@/i18n/provider";

/** 路径对得上、内容不存在：比如没有这张牌、没有这个星座。每一页都会带上它，所以放在浏览器里运行，网页里只多一个引用，不带文字 */
export default function NotFound() {
  return <Missing locale={useI18n().locale} />;
}
