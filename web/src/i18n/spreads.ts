import type { SpreadGroup, SpreadPeriod } from "@/lib/spread";
import type { Locale } from "./config";

type Copy = {
  title: string;
  /** 首页上的一句短介绍 */
  short: string;
  lead: string;
  groups: Record<SpreadGroup, string>;
  /** 每日指引就是每日一牌，免费 */
  daily: string;
  dailyLead: string;
  count: string;
  period: Record<SpreadPeriod, string>;
  drawn: string;
  /** 抽过了，但记录已经删掉 */
  used: string;
  removed: string;
  credits: string;
  member: string;
  /** 抽之前 */
  sample: string;
  unlocked: string;
  deck: string;
  full: string;
  majors: string;
  reversals: string;
  upright: string;
  reversalHint: string;
  ask: string;
  askExample: string;
  choiceExample: string;
  askHint: string;
  draw: string;
  /** 刚问过的，先看那一次 */
  asked: string;
  repeated: string;
  look: string;
  /** 翻牌和解读 */
  flip: string;
  all: string;
  order: string;
  reversed: string;
  meaning: string;
  step: string;
  stuck: string;
  turn: string;
  together: string;
  howTo: string;
  question: string;
  yours: string;
  next: string;
  /** 年度牌阵抽之前：看的是哪十二个月，下次什么时候能抽 */
  covers: string;
  kept: string;
  /** 档案 */
  archive: string;
  archiveLead: string;
  days: string;
  year: string;
  total: string;
  top: string;
  topNone: string;
  suits: string;
  topics: string;
  everyday: string;
  past: string;
  pastEmpty: string;
  remove: string;
  removeAsk: string;
  signin: string;
};

const zh: Copy = {
  title: "塔罗牌阵",
  short: "12 种，3 到 12 张",
  lead: "按你想的事选一个牌阵。每个位置回答一个小问题，最后连起来看。",
  groups: { DAILY: "日常", LOVE: "感情", LIFE: "选择和工作", SELF: "认识自己" },
  daily: "每日指引",
  dailyLead: "今天的一张牌，每天免费。",
  count: "{n} 张",
  period: { DAY: "每天一副", WEEK: "每周一副", YEAR: "十二个月一副" },
  drawn: "抽过了，回去看",
  used: "这个周期抽过了",
  removed: "这个牌阵你已经抽过，记录也删掉了。{date}起可以再抽。",
  credits: "你还能抽 {n} 次，选一个牌阵就可以。",
  member: "会员期间，每个牌阵都能抽。",
  sample: "固定示例，不是你的牌",
  unlocked: "已解锁，可以抽自己的了。",
  deck: "用哪些牌",
  full: "全部 78 张",
  majors: "只用 22 张大牌",
  reversals: "正逆位都有",
  upright: "只用正位",
  reversalHint: "逆位不是坏兆头，只是提醒这股力量可能卡住了，或者用过了头。",
  ask: "想问的事（可以不写）",
  askExample: "例如：最近和朋友的联系变少了，我想怎么做？",
  choiceExample: "例如：A 留在现在的公司，B 换一份工作",
  askHint: "写下的话和这副牌一起存在你的账号里，只有你能看到，可以随时删除。",
  draw: "抽这副牌",
  asked: "{date}刚抽过这个牌阵。先看看那一次也可以。",
  repeated: "{date}问过差不多的事。不妨先看看那一次，想想这几天有什么变化。",
  look: "看那一次",
  flip: "翻开「{name}」",
  all: "全部翻开",
  order: "按顺序翻牌，点已翻开的牌可以回看",
  reversed: "逆位",
  meaning: "牌义",
  step: "可以做的一小步",
  stuck: "卡住或用过头时",
  turn: "可以转回来的方向",
  together: "连起来看",
  howTo: "怎么读这个牌阵",
  question: "留给自己的问题",
  yours: "你问的是：{q}",
  next: "{date}起可以抽下一副。",
  covers: "现在抽，看的是 {span}。下一副要到 {date}才能抽；想看一月到十二月，就等到一月再来。",
  kept: "这副牌已存进占卜档案，只有你能看到，可以随时删除。",
  archive: "占卜档案",
  archiveLead: "只数抽过的牌和问过的事，不评价准不准。",
  days: "近 {n} 天",
  year: "近一年",
  total: "一共 {n} 张牌",
  top: "常出现的牌",
  topNone: "这段时间还没有重复出现的牌。",
  suits: "牌组",
  topics: "常想的事",
  everyday: "日常",
  past: "抽过的牌阵",
  pastEmpty: "抽过的牌阵会留在这里。",
  remove: "删除这一次",
  removeAsk: "删除后不能恢复。如果还在这一副的周期里，删了也不能重抽。确定删除吗？",
  signin: "登录后查看",
};

const ja: Copy = {
  title: "タロットスプレッド",
  short: "3枚から12枚まで12種類",
  lead: "考えたいことに合わせて並べ方を選びましょう。位置ごとに小さな問いに答え、最後にまとめて見ます。",
  groups: { DAILY: "毎日", LOVE: "恋愛", LIFE: "選択と仕事", SELF: "自分を知る" },
  daily: "今日のヒント",
  dailyLead: "今日の一枚。毎日無料です。",
  count: "{n}枚",
  period: { DAY: "1日1回", WEEK: "週に1回", YEAR: "12か月に1回" },
  drawn: "引きました。見返す",
  used: "この期間は引き終わりました",
  removed: "このスプレッドはもう引いていて、記録は削除されています。次は{date}から引けます。",
  credits: "あと{n}回引けます。並べ方を1つ選んでください。",
  member: "会員の間は、どの並べ方も引けます。",
  sample: "固定の見本です。あなたのカードではありません",
  unlocked: "ロックが外れました。自分のカードを引けます。",
  deck: "使うカード",
  full: "78枚すべて",
  majors: "大アルカナ22枚だけ",
  reversals: "正位置と逆位置",
  upright: "正位置だけ",
  reversalHint: "逆位置は悪い知らせではありません。その力がつかえているか、使いすぎているかもしれないという目印です。",
  ask: "聞いてみたいこと（書かなくても大丈夫）",
  askExample: "例：最近友だちとの連絡が減った。どうしたい？",
  choiceExample: "例：A 今の会社に残る、B 転職する",
  askHint: "書いた内容はカードと一緒にあなたのアカウントに保存されます。見られるのは自分だけで、いつでも削除できます。",
  draw: "カードを引く",
  asked: "{date}にこの並べ方を引いています。先にそのときの結果を見てもいいですね。",
  repeated: "{date}に似たことを聞いています。先にそのときの結果を見て、変わったことを考えてみませんか。",
  look: "そのときの結果を見る",
  flip: "「{name}」をめくる",
  all: "すべてめくる",
  order: "順番にめくります。めくったカードはもう一度見られます",
  reversed: "逆位置",
  meaning: "カードの意味",
  step: "できる小さな一歩",
  stuck: "つかえているとき・使いすぎのとき",
  turn: "戻していける方向",
  together: "まとめて見ると",
  howTo: "このスプレッドの読み方",
  question: "自分への問い",
  yours: "聞いたこと：{q}",
  next: "次は{date}から引けます。",
  covers: "いま引くと、{span}の12か月分です。次に引けるのは{date}から。1月から12月までを見たいときは、1月に引いてください。",
  kept: "このカードは占いの記録に保存されました。見られるのは自分だけで、いつでも削除できます。",
  archive: "占いの記録",
  archiveLead: "引いたカードと聞いたことを数えるだけです。当たり外れは評価しません。",
  days: "{n}日間",
  year: "1年間",
  total: "合計{n}枚",
  top: "よく出るカード",
  topNone: "この期間に2回以上出たカードはまだありません。",
  suits: "カードの種類",
  topics: "よく考えていること",
  everyday: "毎日",
  past: "引いたスプレッド",
  pastEmpty: "引いたスプレッドはここに残ります。",
  remove: "この回を削除",
  removeAsk: "削除すると元に戻せません。この期間のうちは、削除しても引き直せません。削除しますか？",
  signin: "ログインして見る",
};

const en: Copy = {
  title: "Tarot spreads",
  short: "12 spreads, 3 to 12 cards",
  lead: "Choose a spread for what is on your mind. Each position answers one small question, and then you read them together.",
  groups: { DAILY: "Everyday", LOVE: "Love", LIFE: "Choices and work", SELF: "Knowing yourself" },
  daily: "Daily card",
  dailyLead: "One card for today, free every day.",
  count: "{n} cards",
  period: { DAY: "One set a day", WEEK: "One set a week", YEAR: "One set for twelve months" },
  drawn: "Drawn. Look again",
  used: "Already drawn this period",
  removed: "You've already drawn this spread, and the record was deleted. You can draw again from {date}.",
  credits: "Draws left: {n}. Choose any spread.",
  member: "As a member you can draw every spread.",
  sample: "A fixed sample, not your cards",
  unlocked: "Unlocked. You can draw your own now.",
  deck: "Which cards",
  full: "All 78 cards",
  majors: "22 major cards only",
  reversals: "Upright and reversed",
  upright: "Upright only",
  reversalHint: "A reversed card is not a bad sign. It only suggests that this strength may be stuck or overused.",
  ask: "Your question (optional)",
  askExample: "For example: A friend and I talk less these days. What do I want to do?",
  choiceExample: "For example: A, stay at my company. B, take a new job",
  askHint: "What you write is kept in your account with these cards. Only you can see it, and you can delete it any time.",
  draw: "Draw the cards",
  asked: "You drew this spread on {date}. You could look at that one first.",
  repeated: "You asked something similar on {date}. You could look at that one first and think about what has changed.",
  look: "See that draw",
  flip: "Turn over “{name}”",
  all: "Turn over all",
  order: "Turn the cards in order. Tap an open card to see it again",
  reversed: "Reversed",
  meaning: "Meaning",
  step: "One small step",
  stuck: "When it is stuck or overused",
  turn: "A way to turn it around",
  together: "Read together",
  howTo: "How to read this spread",
  question: "A question for yourself",
  yours: "You asked: {q}",
  next: "Next draw from {date}.",
  covers: "Drawing now covers {span}. You can draw the next set from {date}. For January to December, come back in January.",
  kept: "This draw is kept in your reading archive. Only you can see it, and you can delete it any time.",
  archive: "Reading archive",
  archiveLead: "This only counts the cards you drew and what you asked about. It does not judge whether they came true.",
  days: "{n} days",
  year: "1 year",
  total: "{n} cards in all",
  top: "Cards that keep appearing",
  topNone: "No card has come up twice in this period.",
  suits: "Card groups",
  topics: "What was on your mind",
  everyday: "Everyday",
  past: "Your spreads",
  pastEmpty: "Spreads you draw will stay here.",
  remove: "Delete this draw",
  removeAsk: "This can't be undone, and deleting it doesn't let you draw again before the period ends. Delete it?",
  signin: "Sign in to see",
};

const ko: Copy = {
  title: "타로 스프레드",
  short: "3장부터 12장까지 12가지",
  lead: "생각하는 일에 맞는 배열을 골라요. 자리마다 작은 물음에 답하고, 마지막에 함께 이어서 봐요.",
  groups: { DAILY: "일상", LOVE: "사랑", LIFE: "선택과 일", SELF: "나를 알기" },
  daily: "오늘의 카드",
  dailyLead: "오늘의 카드 한 장, 매일 무료예요.",
  count: "{n}장",
  period: { DAY: "하루 한 번", WEEK: "한 주에 한 번", YEAR: "열두 달에 한 번" },
  drawn: "뽑았어요. 다시 보기",
  used: "이번 기간에는 이미 뽑았어요",
  removed: "이 스프레드는 이미 뽑았고 기록은 지워졌어요. {date}부터 다시 뽑을 수 있어요.",
  credits: "{n}번 더 뽑을 수 있어요. 배열을 하나 고르세요.",
  member: "멤버십 동안에는 모든 배열을 뽑을 수 있어요.",
  sample: "고정된 예시예요. 내 카드가 아니에요",
  unlocked: "열렸어요. 이제 내 카드를 뽑을 수 있어요.",
  deck: "쓸 카드",
  full: "78장 모두",
  majors: "메이저 22장만",
  reversals: "정방향과 역방향",
  upright: "정방향만",
  reversalHint: "역방향은 나쁜 징조가 아니에요. 그 힘이 막혔거나 지나치게 쓰였을 수 있다는 표시예요.",
  ask: "묻고 싶은 일 (안 써도 돼요)",
  askExample: "예: 요즘 친구와 연락이 줄었어요. 나는 어떻게 하고 싶나요?",
  choiceExample: "예: A 지금 회사에 남기, B 이직하기",
  askHint: "쓴 내용은 카드와 함께 내 계정에 저장돼요. 나만 볼 수 있고 언제든 지울 수 있어요.",
  draw: "카드 뽑기",
  asked: "{date}에 이 배열을 뽑았어요. 그때 결과를 먼저 봐도 좋아요.",
  repeated: "{date}에 비슷한 일을 물었어요. 그때 결과를 먼저 보고 달라진 점을 떠올려 보세요.",
  look: "그때 결과 보기",
  flip: "‘{name}’ 뒤집기",
  all: "모두 뒤집기",
  order: "차례로 뒤집어요. 뒤집은 카드는 다시 볼 수 있어요",
  reversed: "역방향",
  meaning: "카드의 뜻",
  step: "할 수 있는 작은 한 걸음",
  stuck: "막혔거나 지나칠 때",
  turn: "되돌려 볼 방향",
  together: "이어서 보면",
  howTo: "이 배열 읽는 법",
  question: "나에게 남기는 질문",
  yours: "내가 물은 것: {q}",
  next: "다음은 {date}부터 뽑을 수 있어요.",
  covers: "지금 뽑으면 {span}의 열두 달을 봐요. 다음은 {date}부터 뽑을 수 있어요. 1월부터 12월까지 보고 싶다면 1월에 뽑으세요.",
  kept: "이 카드는 타로 기록에 저장됐어요. 나만 볼 수 있고 언제든 지울 수 있어요.",
  archive: "타로 기록",
  archiveLead: "뽑은 카드와 물은 일을 세기만 해요. 맞았는지는 따지지 않아요.",
  days: "{n}일",
  year: "1년",
  total: "모두 {n}장",
  top: "자주 나온 카드",
  topNone: "이 기간에 두 번 이상 나온 카드는 아직 없어요.",
  suits: "카드 묶음",
  topics: "자주 생각한 일",
  everyday: "일상",
  past: "뽑은 스프레드",
  pastEmpty: "뽑은 스프레드가 여기에 남아요.",
  remove: "이번 기록 지우기",
  removeAsk: "지우면 되돌릴 수 없어요. 기간이 끝나기 전에는 지워도 다시 뽑을 수 없어요. 지울까요?",
  signin: "로그인하고 보기",
};

export const spreads: Record<Locale, Copy> = { "zh-Hans": zh, ja, en, ko };
