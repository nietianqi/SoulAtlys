import type { Locale } from "./config";

/** 运营后台的接口耗时。P50、P95、P99 是通用写法，不翻译 */
type Speed = { title: string; hint: string; show: string; times: string; slowest: string; none: string };

export const speed: Record<Locale, Speed> = {
  "zh-Hans": {
    title: "接口快慢",
    hint: "单位是毫秒。P95 是 40，意思是 100 次里有 95 次在 40 毫秒以内。每个接口只看最近 500 次，服务重启后重新算，不记录是谁访问的。",
    show: "查看最慢的接口",
    times: "{n} 次",
    slowest: "最慢 {n}",
    none: "还没有数据。",
  },
  ja: {
    title: "API の応答時間",
    hint: "単位はミリ秒です。P95 が 40 なら、100 回のうち 95 回は 40 ミリ秒以内という意味です。API ごとに直近 500 回だけを見ます。再起動すると最初から数え直します。誰のアクセスかは記録しません。",
    show: "遅い API を見る",
    times: "{n} 回",
    slowest: "最大 {n}",
    none: "まだデータがありません。",
  },
  en: {
    title: "API response times",
    hint: "All numbers are in milliseconds. A P95 of 40 means 95 out of 100 requests finished within 40 ms. Each endpoint covers its last 500 requests and starts over when the server restarts. It doesn't record who made a request.",
    show: "Show the slowest endpoints",
    times: "{n} requests",
    slowest: "slowest {n}",
    none: "No data yet.",
  },
  ko: {
    title: "API 응답 시간",
    hint: "단위는 밀리초예요. P95가 40이면 100번 중 95번은 40밀리초 안에 끝났다는 뜻이에요. API마다 최근 500번만 보고, 서버를 다시 시작하면 처음부터 다시 세요. 누가 접속했는지는 기록하지 않아요.",
    show: "느린 API 보기",
    times: "{n}회",
    slowest: "최대 {n}",
    none: "아직 데이터가 없어요.",
  },
};
