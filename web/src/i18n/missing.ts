import type { Locale } from "./config";

/** 找不到页面时的文字 */
export const missing: Record<Locale, { title: string; lead: string; home: string; explore: string; library: string }> = {
  "zh-Hans": { title: "没有找到这个页面", lead: "可能是网址少了几个字，也可能内容已经移走或删除了。", home: "回到首页", explore: "去探索页看看", library: "按主题找内容" },
  ja: { title: "ページが見つかりません", lead: "URLが途中で切れているか、ページが移動・削除された可能性があります。", home: "ホームに戻る", explore: "さがすページへ", library: "テーマから探す" },
  en: { title: "We couldn't find this page", lead: "The link may be incomplete, or the page may have been moved or deleted.", home: "Go to home", explore: "Explore", library: "Browse by topic" },
  ko: { title: "페이지를 찾을 수 없어요", lead: "주소가 잘렸거나, 페이지가 옮겨졌거나 삭제됐을 수 있어요.", home: "홈으로 가기", explore: "탐색으로 가기", library: "주제별로 찾기" },
};
