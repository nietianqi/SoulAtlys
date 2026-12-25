import type { Locale } from "./config";

/** 运营后台的来访统计 */
type Visits = {
  title: string; hint: string; show: string; none: string;
  sources: string; pages: string;
  numbers: string;
  names: Record<"SEARCH" | "AI" | "LINK" | "DIRECT", string>;
};

export const visits: Record<Locale, Visits> = {
  "zh-Hans": {
    title: "从来访到注册",
    hint: "最近 28 天的总数，同一个标签页只算一次。先看从哪里来，再看其中多少人用了工具、多少人注册了。只有总数，不记是谁。浏览器设了不要跟踪的不算，爬虫也不算，所以会比实际少一些。搜了什么词要到 Google Search Console 里看。",
    show: "查看来访统计",
    none: "还没有数据。",
    sources: "从哪里来",
    pages: "先打开哪一页",
    numbers: "来访 {a} · 用了工具 {b} · 注册 {c}",
    names: { SEARCH: "其他搜索引擎", AI: "AI 对话工具", LINK: "其他网站", DIRECT: "直接打开或没带来源" },
  },
  ja: {
    title: "訪問から登録まで",
    hint: "直近 28 日の合計です。同じタブは 1 回だけ数えます。どこから来たか、そのうち何人がツールを使い、何人が登録したかを見られます。数だけを残し、誰かは記録しません。追跡を拒否する設定のブラウザーと検索ロボットは数えないので、実際より少なめです。検索された言葉は Google Search Console で確認してください。",
    show: "訪問の集計を見る",
    none: "まだデータがありません。",
    sources: "どこから来たか",
    pages: "最初に開いたページ",
    numbers: "訪問 {a} · ツール利用 {b} · 登録 {c}",
    names: { SEARCH: "その他の検索エンジン", AI: "AI チャット", LINK: "ほかのサイト", DIRECT: "直接、または不明" },
  },
  en: {
    title: "From visit to sign-up",
    hint: "Totals for the last 28 days, with each browser tab counted once. See where people came from, how many used a tool and how many signed up. Only totals are kept, never who it was. Browsers that ask not to be tracked and search robots are left out, so real numbers are a little higher. For the words people searched, use Google Search Console.",
    show: "Show visit totals",
    none: "No data yet.",
    sources: "Where they came from",
    pages: "First page opened",
    numbers: "{a} visits · {b} used a tool · {c} signed up",
    names: { SEARCH: "Other search engines", AI: "AI chat tools", LINK: "Other sites", DIRECT: "Direct or unknown" },
  },
  ko: {
    title: "방문에서 가입까지",
    hint: "최근 28일의 합계예요. 같은 탭은 한 번만 세요. 어디에서 왔는지, 그중 몇 명이 도구를 쓰고 몇 명이 가입했는지 볼 수 있어요. 숫자만 남기고 누구인지는 기록하지 않아요. 추적을 거부한 브라우저와 검색 로봇은 세지 않아서 실제보다 조금 적어요. 검색한 말은 Google Search Console에서 확인하세요.",
    show: "방문 합계 보기",
    none: "아직 데이터가 없어요.",
    sources: "어디에서 왔나요",
    pages: "처음 연 페이지",
    numbers: "방문 {a} · 도구 사용 {b} · 가입 {c}",
    names: { SEARCH: "다른 검색 엔진", AI: "AI 대화 도구", LINK: "다른 사이트", DIRECT: "직접 방문 또는 알 수 없음" },
  },
};
