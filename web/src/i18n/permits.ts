import type { Locale } from "./config";

/** 隐私中心的「我的授权」：同意计入报告的测评、同意给对方看的双人测评、留给服务者的一句话 */
type Copy = {
  title: string;
  lead: string;
  empty: string;
  /** {title} 测评名称，{date} 作答日期 */
  study: string;
  studyHint: string;
  /** {name} 对方的称呼 */
  pair: string;
  pairHint: string;
  open: string;
  /** {time} 预约时间 */
  share: string;
  shareHint: string;
  revoke: string;
  revoked: string;
};

export const permits: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "我的授权",
    lead: "你同意过的都在这里，随时可以撤回。",
    empty: "现在没有任何授权。记录默认不进入公开帖子、倾诉、咨询或 AI。",
    study: "{title} · {date}",
    studyHint: "计入在日适应报告的汇总。撤回后，新的汇总里不再有这次结果。",
    pair: "和{name}的双人关系测评",
    pairHint: "两个人都同意时，对方能看到共同报告。撤回后，对方看不到你的部分，也不会收到通知。",
    open: "查看",
    share: "留给服务者的一句话 · {time}",
    shareHint: "只对这一次预约有效，会谈结束或撤回后失效。",
    revoke: "撤回",
    revoked: "已撤回。",
  },
  ja: {
    title: "許可した内容",
    lead: "同意したものはすべてここにあり、いつでも取り消せます。",
    empty: "いま許可しているものはありません。記録は、公開投稿・傾聴・カウンセリング・AI には初期設定で使われません。",
    study: "{title} · {date}",
    studyHint: "「日本での暮らしレポート」の集計に入っています。取り消すと、新しい集計にこの結果は入りません。",
    pair: "{name}さんとの関係チェック",
    pairHint: "二人とも同意すると、相手も共同レポートを見られます。取り消すと相手からあなたの分は見えなくなり、通知も届きません。",
    open: "見る",
    share: "相手に残したひとこと · {time}",
    shareHint: "この予約だけに有効で、相談が終わるか取り消すと見られなくなります。",
    revoke: "取り消す",
    revoked: "取り消しました。",
  },
  en: {
    title: "What I've allowed",
    lead: "Everything you've agreed to is here, and you can take it back at any time.",
    empty: "You haven't allowed anything right now. Notes never go into public posts, sessions or AI unless you choose to share them.",
    study: "{title} · {date}",
    studyHint: "Counted in the totals for our Life in Japan report. Once you take it back, new totals no longer include this result.",
    pair: "Two of Us with {name}",
    pairHint: "When you both agree, the other person can see the shared report. If you take it back, they can't see your part, and they aren't notified.",
    open: "View",
    share: "Message for your listener or counselor · {time}",
    shareHint: "Valid for this booking only. It stops being visible when the session ends or you take it back.",
    revoke: "Take back",
    revoked: "Taken back.",
  },
  ko: {
    title: "내가 허용한 것",
    lead: "동의한 내용이 모두 여기에 있고, 언제든 철회할 수 있어요.",
    empty: "지금 허용한 것이 없어요. 기록은 기본적으로 공개 글, 경청, 상담, AI에 쓰이지 않아요.",
    study: "{title} · {date}",
    studyHint: "‘일본 생활 리포트’ 집계에 들어가 있어요. 철회하면 새 집계에는 이 결과가 들어가지 않아요.",
    pair: "{name}님과의 관계 테스트",
    pairHint: "두 사람이 모두 동의하면 상대도 공동 리포트를 볼 수 있어요. 철회하면 상대에게 내 부분이 보이지 않고, 알림도 가지 않아요.",
    open: "보기",
    share: "상대에게 남긴 한마디 · {time}",
    shareHint: "이번 예약에만 유효하고, 상담이 끝나거나 철회하면 볼 수 없어요.",
    revoke: "철회",
    revoked: "철회했어요.",
  },
};
