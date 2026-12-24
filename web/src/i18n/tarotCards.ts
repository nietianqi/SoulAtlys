import type { Locale } from "./config.ts";

/** 单张牌页、图鉴页和牌阵说明页的文字。只在服务端引用 */
type Copy = {
  /** 搜索结果里的标题和说明；说明前面会接上这张牌的第一句话 */
  title: string;
  description: string;
  spreadTitle: string;
  spreadDescription: string;
  pick: string;
  upright: string;
  reversed: string;
  reversedNote: string;
  /** 抽到这张牌，想知道对方怎么想 */
  feel: string;
  feelNote: string;
  feelLook: string;
  feelAsk: string;
  question: string;
  near: string;
  nearMajor: string;
  nearNumber: string;
  nearCourt: string;
  prev: string;
  next: string;
  order: string;
  all: string;
  draw: string;
  drawNote: string;
  spreads: string;
  spreadsLead: string;
  count: string;
  when: string;
  places: string;
  /** 每周和年度牌阵的位置不是固定的名字 */
  week: string;
  year: string;
  read: string;
  example: string;
  close: string;
  start: string;
  others: string;
};

export const tarotCards: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "塔罗牌{name}的含义：正位、逆位、感情与工作",
    description: "看看它在正位和逆位、感情和工作里分别提醒什么，以及想知道对方怎么想时可以留意什么。",
    spreadTitle: "塔罗牌阵“{name}”：{n} 张牌怎么摆、怎么读",
    spreadDescription: "什么时候适合用、每个位置问什么、怎样把几张牌连起来看。",
    pick: "你在想哪方面的事？",
    upright: "正位的意思",
    reversed: "逆位的意思",
    reversedNote: "逆位不是坏兆头，只是提醒这股力量可能卡住了，或者用过了头。",
    feel: "抽到{name}，想知道对方怎么想？",
    feelNote: "牌看不到对方心里的想法。能帮上忙的，是看对方做了什么，再问一句。",
    feelLook: "可以留意",
    feelAsk: "可以这样问",
    question: "这张牌想问你",
    near: "一起看看这些牌",
    nearMajor: "和它意思相近，或者正好相对的牌。",
    nearNumber: "同一个数字常和“{word}”有关。对照另外三个牌组，会更容易记住。",
    nearCourt: "同一种人物在另外三个牌组里的样子。",
    prev: "上一张",
    next: "下一张",
    order: "按顺序看",
    all: "全部 78 张牌",
    draw: "抽今天的一张牌",
    drawNote: "每天免费一次",
    spreads: "12 种牌阵怎么用",
    spreadsLead: "几张牌放在一起，每个位置回答一个小问题。",
    count: "{n} 张",
    when: "什么时候用",
    places: "每个位置问什么",
    week: "周一到周日，每天一张",
    year: "从抽牌的月份开始，每月一张",
    read: "怎么连起来读",
    example: "可以这样问",
    close: "看完后问问自己",
    start: "用这个牌阵抽牌",
    others: "其他牌阵",
  },
  ja: {
    title: "タロット「{name}」の意味｜正位置・逆位置、恋愛と仕事",
    description: "正位置と逆位置、恋愛と仕事での読み方、相手の気持ちが気になるときのヒントをまとめました。",
    spreadTitle: "タロット「{name}」{n}枚の並べ方と読み方",
    spreadDescription: "向いている場面、それぞれの位置の意味、カードをつなげて読むコツをまとめました。",
    pick: "どんなことで読みたいですか？",
    upright: "正位置の意味",
    reversed: "逆位置の意味",
    reversedNote: "逆位置は悪い知らせではありません。その力がつかえているか、使いすぎているかもしれないという目印です。",
    feel: "「{name}」が出て、相手の気持ちが気になるとき",
    feelNote: "カードで相手の心の中は見えません。頼りになるのは、相手の行動を見ることと、ひとこと聞いてみることです。",
    feelLook: "見てみたいところ",
    feelAsk: "こう聞いてみる",
    question: "このカードからの問い",
    near: "あわせて見たいカード",
    nearMajor: "意味が近い、または対になるカードです。",
    nearNumber: "この数字がよく表すのは「{word}」です。ほかの3つのスートと見くらべると覚えやすくなります。",
    nearCourt: "同じ人物が、ほかの3つのスートではどう描かれるか見くらべてみましょう。",
    prev: "前のカード",
    next: "次のカード",
    order: "順番に見る",
    all: "78枚の一覧",
    draw: "今日の一枚を引く",
    drawNote: "1日1回、無料",
    spreads: "12種類のスプレッドの読み方",
    spreadsLead: "何枚かを並べ、位置ごとに小さな問いに答えていきます。",
    count: "{n}枚",
    when: "向いている場面",
    places: "それぞれの位置の意味",
    week: "月曜から日曜まで、1日1枚",
    year: "引いた月から、1か月に1枚",
    read: "つなげて読むコツ",
    example: "質問の例",
    close: "読み終えたら考えたいこと",
    start: "このスプレッドで引く",
    others: "ほかのスプレッド",
  },
  en: {
    title: "{name} Tarot Meaning: Upright, Reversed, Love",
    description: "Upright, reversed, in love and at work, plus what to notice when you wonder how they feel.",
    spreadTitle: "{name}: {n}-Card Tarot Spread",
    spreadDescription: "When to use it, what each position asks, and how to read the cards together.",
    pick: "What are you thinking about?",
    upright: "Upright meaning",
    reversed: "Reversed meaning",
    reversedNote: "A reversed card is not a bad sign. It only suggests that this strength may be stuck or overused.",
    feel: "Drew {name} and wondering how they feel about you?",
    feelNote: "A card can't show you what's in someone else's mind. What helps is noticing what they do, then asking.",
    feelLook: "What to notice",
    feelAsk: "What you could ask",
    question: "A question from this card",
    near: "Cards to compare",
    nearMajor: "Cards that are close to it in meaning, or its opposite.",
    nearNumber: "This number often speaks of “{word}”. Comparing the other three suits makes it easier to remember.",
    nearCourt: "The same figure as it appears in the other three suits.",
    prev: "Previous",
    next: "Next",
    order: "In order",
    all: "All 78 cards",
    draw: "Draw today's card",
    drawNote: "Free, once a day",
    spreads: "How to read the 12 spreads",
    spreadsLead: "Several cards together, each position answering one small question.",
    count: "{n} cards",
    when: "When to use it",
    places: "What each position asks",
    week: "Monday to Sunday, one card a day",
    year: "One card a month, starting with the month you draw",
    read: "Reading the cards together",
    example: "An example question",
    close: "One question to finish",
    start: "Draw with this spread",
    others: "Other spreads",
  },
  ko: {
    title: "{name} 타로 카드 의미: 정방향·역방향, 연애와 일",
    description: "정방향과 역방향, 연애와 일에서의 의미, 상대의 속마음이 궁금할 때 살펴볼 점을 정리했어요.",
    spreadTitle: "타로 배열 ‘{name}’: {n}장 놓는 법과 읽는 법",
    spreadDescription: "언제 쓰면 좋은지, 자리마다 무엇을 묻는지, 카드를 어떻게 이어 읽는지 정리했어요.",
    pick: "어떤 일로 읽어 볼까요?",
    upright: "정방향 의미",
    reversed: "역방향 의미",
    reversedNote: "역방향은 나쁜 징조가 아니에요. 그 힘이 막혔거나 지나치게 쓰였을 수 있다는 표시예요.",
    feel: "{name} 카드, 상대의 속마음이 궁금할 때",
    feelNote: "카드로 상대의 마음속을 볼 수는 없어요. 도움이 되는 것은 상대의 행동을 보고, 한마디 물어보는 일이에요.",
    feelLook: "살펴볼 점",
    feelAsk: "이렇게 물어봐요",
    question: "이 카드가 묻는 것",
    near: "함께 보면 좋은 카드",
    nearMajor: "뜻이 가깝거나 서로 짝이 되는 카드예요.",
    nearNumber: "이 숫자의 주제: {word}. 다른 세 슈트와 견줘 보면 외우기 쉬워요.",
    nearCourt: "같은 인물이 다른 세 슈트에서는 어떤 모습인지 견줘 보세요.",
    prev: "이전 카드",
    next: "다음 카드",
    order: "차례로 보기",
    all: "78장 모두 보기",
    draw: "오늘의 카드 뽑기",
    drawNote: "하루 한 번 무료",
    spreads: "12가지 배열 읽는 법",
    spreadsLead: "여러 장을 놓고 자리마다 작은 질문 하나에 답해요.",
    count: "{n}장",
    when: "이럴 때 써요",
    places: "자리마다 묻는 것",
    week: "월요일부터 일요일까지 하루 한 장",
    year: "뽑은 달부터 한 달에 한 장",
    read: "이어서 읽는 법",
    example: "질문 예시",
    close: "다 읽고 생각해 볼 것",
    start: "이 배열로 뽑기",
    others: "다른 배열",
  },
};
