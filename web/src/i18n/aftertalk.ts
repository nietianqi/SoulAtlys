import type { Locale } from "./config";

/** 谈完以后（会谈结束页、预约详情、我谈过的人）的界面文字 */
type Copy = {
  ended: string;
  /** 到点后服务端结算要等几秒到半分钟 */
  settling: string;
  transcript: string;
  detail: string;
  /** 带走一句话 */
  take: string;
  takeHint: string;
  takePh: string;
  takeSave: string;
  taken: string;
  see: string;
  /** 再约同一位 */
  again: string;
  sameWay: string;
  other: string;
  noFree: string;
  wait: string;
  waitLogin: string;
  waiting: string;
  stopWait: string;
  changed: string;
  toPage: string;
  paused: string;
  next: string;
  /** 回来看看 */
  onlyYou: string;
  replies: { BETTER: string; SAME: string; HARDER: string; OVER: string };
  enough: string;
  enoughDone: string;
  home: string;
  /** 我谈过的人 */
  people: string;
  last: string;
  all: string;
  onlyThis: string;
  session: string;
};

export const aftertalk: Record<Locale, Copy> = {
  "zh-Hans": {
    ended: "这次谈完了",
    settling: "正在记录这次会谈，大约半分钟就好。",
    transcript: "看这次的聊天记录",
    detail: "查看预约详情",
    take: "想带走哪一句？",
    takeHint: "可以不写。会存进你的心事，只有你能看到，不记录是和谁谈的。",
    takePh: "例如：先说感受，再说要求",
    takeSave: "存进心事",
    taken: "已存进心事。",
    see: "去看看",
    again: "再约 {name}",
    sameWay: "和上次一样用{lang}、{mode}。选一个时段，下一步再确认和付款。",
    other: "看其他时段",
    noFree: "近两周没有空档。",
    wait: "有空档时告诉我",
    waitLogin: "登录后可以等空档",
    waiting: "正在等这位的空档。30 天内有空档会通知你，不会自动预约。",
    stopWait: "不等了",
    changed: "对方现在不提供上次的语言或方式，请到主页重新选。",
    toPage: "看看主页",
    paused: "暂时不接受预约。",
    next: "已约好 {time}",
    onlyYou: "只有你能看到，对方看不到。",
    replies: {
      BETTER: "听到有好转，真好。以后想聊，随时回来。",
      SAME: "没有变化也很正常。可以再谈一次，也可以过几天再看。",
      HARDER: "这段时间不容易。可以再约一次，也可以先看看求助资源。",
      OVER: "好，这件事就先放下。以后想聊，随时回来。",
    },
    enough: "到这里就好",
    enoughDone: "好，就到这里。以后想聊，随时回来。",
    home: "回首页",
    people: "我谈过的人",
    last: "上次 {date} · 谈过 {n} 次",
    all: "全部 {n} 位",
    onlyThis: "只等 {name}",
    session: "{date}的会谈",
  },
  ja: {
    ended: "今回のお話が終わりました",
    settling: "今回の記録をまとめています。30秒ほどお待ちください。",
    transcript: "今回のチャットを見る",
    detail: "予約の詳細を見る",
    take: "持ち帰りたいひとことは？",
    takeHint: "書かなくても大丈夫です。「わたしの記録」に保存され、見られるのはあなただけです。誰と話したかは残しません。",
    takePh: "例：先に気持ちを伝えて、それからお願いする",
    takeSave: "記録に保存",
    taken: "記録に保存しました。",
    see: "見に行く",
    again: "{name}さんをもう一度予約",
    sameWay: "前回と同じ{lang}・{mode}です。時間を選ぶと、次の画面で確認とお支払いに進みます。",
    other: "ほかの時間を見る",
    noFree: "この2週間は空きがありません。",
    wait: "空きが出たら知らせる",
    waitLogin: "ログインして空きを待つ",
    waiting: "この方の空きを待っています。30日以内に空きが出たらお知らせします。自動では予約されません。",
    stopWait: "待つのをやめる",
    changed: "前回の言語または方法は現在対応していません。プロフィールから選び直してください。",
    toPage: "プロフィールを見る",
    paused: "現在、予約を受け付けていません。",
    next: "{time} に予約済み",
    onlyYou: "見られるのはあなただけです。担当者には見えません。",
    replies: {
      BETTER: "よくなったと聞けて何よりです。話したくなったら、いつでもどうぞ。",
      SAME: "変わらないのも自然なことです。もう一度話しても、数日後にまた見ても大丈夫です。",
      HARDER: "つらい時間でしたね。もう一度予約することも、先に相談先を見ることもできます。",
      OVER: "では、この件はここまでにしましょう。話したくなったら、いつでもどうぞ。",
    },
    enough: "ここまでで大丈夫",
    enoughDone: "では、ここまでにしましょう。話したくなったら、いつでもどうぞ。",
    home: "ホームへ",
    people: "話したことのある人",
    last: "前回 {date}・{n}回",
    all: "全{n}人",
    onlyThis: "{name}さんだけを待つ",
    session: "{date}のお話",
  },
  en: {
    ended: "This session has ended",
    settling: "Wrapping up this session. It takes about half a minute.",
    transcript: "See the chat from this session",
    detail: "View booking details",
    take: "What would you like to take with you?",
    takeHint: "Optional. It goes into your journal, where only you can see it. We don't note who you talked with.",
    takePh: "For example: say how I feel first, then what I need",
    takeSave: "Save to journal",
    taken: "Saved to your journal.",
    see: "Open it",
    again: "Book {name} again",
    sameWay: "Same as last time: {lang}, {mode}. Pick a time, then confirm and pay on the next page.",
    other: "See other times",
    noFree: "No openings in the next two weeks.",
    wait: "Tell me when there's an opening",
    waitLogin: "Sign in to wait for an opening",
    waiting: "Waiting for an opening. We'll tell you if one comes up within 30 days. Nothing is booked for you.",
    stopWait: "Stop waiting",
    changed: "The language or format you used last time isn't offered now. Please choose again on the profile.",
    toPage: "View profile",
    paused: "Not taking bookings right now.",
    next: "Booked for {time}",
    onlyYou: "Only you can see this. The other person can't.",
    replies: {
      BETTER: "Good to hear it's better. Come back any time you want to talk.",
      SAME: "No change is normal too. You can talk again, or look again in a few days.",
      HARDER: "That sounds hard. You can book again, or look at the help resources first.",
      OVER: "All right, let's leave this one here. Come back any time you want to talk.",
    },
    enough: "This is enough for now",
    enoughDone: "All right, that's it for now. Come back any time you want to talk.",
    home: "Go to home",
    people: "People I've talked with",
    last: "Last on {date} · {n} in total",
    all: "All {n}",
    onlyThis: "Only {name}",
    session: "Session on {date}",
  },
  ko: {
    ended: "이번 대화가 끝났어요",
    settling: "이번 대화를 정리하고 있어요. 30초쯤 걸려요.",
    transcript: "이번 채팅 보기",
    detail: "예약 자세히 보기",
    take: "가져가고 싶은 한마디가 있나요?",
    takeHint: "적지 않아도 돼요. 나의 기록에 저장되고 나만 볼 수 있어요. 누구와 이야기했는지는 남기지 않아요.",
    takePh: "예: 먼저 내 마음을 말하고, 그다음 부탁하기",
    takeSave: "나의 기록에 저장",
    taken: "나의 기록에 저장했어요.",
    see: "보러 가기",
    again: "{name} 님 다시 예약하기",
    sameWay: "지난번과 같은 {lang}, {mode}이에요. 시간을 고르면 다음 화면에서 확인하고 결제해요.",
    other: "다른 시간 보기",
    noFree: "앞으로 2주 동안 빈 시간이 없어요.",
    wait: "빈 시간이 생기면 알려 주세요",
    waitLogin: "로그인하고 빈 시간 기다리기",
    waiting: "이분의 빈 시간을 기다리고 있어요. 30일 안에 생기면 알려 드려요. 자동으로 예약되지는 않아요.",
    stopWait: "그만 기다리기",
    changed: "지난번의 언어나 방식은 지금 제공하지 않아요. 프로필에서 다시 골라 주세요.",
    toPage: "프로필 보기",
    paused: "지금은 예약을 받지 않아요.",
    next: "{time} 예약됨",
    onlyYou: "나만 볼 수 있어요. 상대방에게는 보이지 않아요.",
    replies: {
      BETTER: "나아졌다니 다행이에요. 이야기하고 싶을 때 언제든 오세요.",
      SAME: "그대로인 것도 자연스러워요. 한 번 더 이야기해도, 며칠 뒤에 다시 봐도 괜찮아요.",
      HARDER: "많이 힘드셨겠어요. 다시 예약해도 되고, 먼저 도움 받을 곳을 봐도 돼요.",
      OVER: "그럼 이 일은 여기까지 할게요. 이야기하고 싶을 때 언제든 오세요.",
    },
    enough: "여기까지면 충분해요",
    enoughDone: "그럼 여기까지 할게요. 이야기하고 싶을 때 언제든 오세요.",
    home: "홈으로",
    people: "이야기 나눈 사람",
    last: "지난번 {date} · {n}번",
    all: "전체 {n}명",
    onlyThis: "{name} 님만 기다리기",
    session: "{date}의 대화",
  },
};
