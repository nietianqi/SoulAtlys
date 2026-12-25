import type { Locale } from "../../i18n/config.ts";

/**
 * 年度牌阵多写的一段：新年怎么用，和这一年的年度牌。牌阵从抽牌那个月起算十二个月，不是一月到十二月，所以标题不写年份。
 * 年度牌跟着年份走，{year} 是大家现在说的“新的一年”（见 skyNow.ts 的 comingYear），
 * {sum} 是把年份的数字加起来的算式，{n}、{card}、{words} 是对应的大牌的编号、名称和关键词
 */
type YearText = { title: string; description: string; heading: string; steps: readonly string[]; card: string; about: string };

export const yearText: Record<Locale, YearText> = {
  "zh-Hans": {
    title: "塔罗年度牌阵：未来 12 个月，每个月看一张",
    description: "抽 12 张塔罗牌看未来 12 个月，从抽牌的那个月算起，每月一张。这里写了每个位置问什么、怎么连起来读、新年怎么用这个牌阵，还有今年的年度牌怎么算。",
    heading: "新年用这个牌阵，可以这样做",
    steps: [
      "抽牌前，先写下过去一年最想记住的一件事，和一件想放下的事。",
      "从抽牌的那个月算起，十二个月各一张，抽完要满十二个月才能再抽。想正好从一月看到十二月，就等到一月再抽。",
      "看哪几个月出了大阿尔卡那，在日历上圈出来，那几个月少排一点事。",
      "数一数哪个牌组最多：权杖是行动，圣杯是感情，宝剑是想法，星币是日常和钱。它可以当作这一年的主题。",
      "每个月初回来看当月那一张，写一句话。到了年底，再从头读一遍。",
    ],
    card: "{year} 年的年度牌是“{card}”",
    about: "把年份的数字加起来：{sum}，对应编号 {n} 的大阿尔卡那“{card}”，关键词是{words}。这是常见的算法，不是对这一年的预告，可以拿来给自己定一个主题。",
  },
  ja: {
    title: "タロット1年スプレッド｜これからの12か月を1枚ずつ",
    description: "引いた月から数えて12か月、ひと月に1枚ずつ見る12枚のスプレッドです。それぞれの位置の意味、つなげて読むコツ、新年の使い方、イヤーカードの数え方をまとめました。",
    heading: "新年に使うときの手順",
    steps: [
      "引く前に、この1年でいちばん覚えておきたいことと、手放したいことを1つずつ書きます。",
      "引いた月から数えて、12か月に1枚ずつ。次に引けるのは12か月後です。1月から12月までをそろえたいときは、1月になってから引きます。",
      "大アルカナが出た月をカレンダーに丸で囲み、その月は予定を少し減らします。",
      "いちばん多いスートを数えます。ワンドは行動、カップは感情、ソードは考え、ペンタクルは暮らしとお金。1年のテーマにできます。",
      "毎月のはじめに、その月の1枚を見返してひとこと書きます。年末に、最初から読み返してみましょう。",
    ],
    card: "{year}年のイヤーカードは「{card}」",
    about: "年の数字を足すと {sum}。{n}番の大アルカナ「{card}」にあたり、キーワードは{words}です。よく使われる数え方で、その年の出来事を予告するものではありません。自分のテーマを決めるヒントにしてください。",
  },
  en: {
    title: "Year-Ahead Tarot Spread: One Card for Each Month",
    description: "A tarot spread for the next twelve months, one card a month, starting with the month you draw. See what each position asks, how to read the cards together, how to use it at New Year and how to find the tarot card of the year.",
    heading: "How to use this spread at New Year",
    steps: [
      "Before you draw, write down one thing from the past year you want to remember and one you'd like to leave behind.",
      "There's one card a month, starting with the month you draw, and you can draw again after twelve months. If you want January to December, wait until January.",
      "Circle the months with a major arcana card on your calendar and plan a little less for them.",
      "Count which suit comes up most. Wands are action, Cups are feelings, Swords are thoughts, Pentacles are daily life and money. That can be your theme for the year.",
      "On the first of each month, come back to that month's card and write one line. In December, read the whole year from the start.",
    ],
    card: "The {year} tarot card of the year is {card}",
    about: "Add up the digits of the year: {sum}. That's {card}, number {n} in the major arcana, and its keywords are {words}. It's a common way to count, not a forecast for the year. Use it to choose a theme of your own.",
  },
  ko: {
    title: "1년 타로 배열: 앞으로 열두 달을 한 달에 한 장씩",
    description: "뽑은 달부터 열두 달을 한 달에 한 장씩 보는 타로 배열이에요. 자리마다 묻는 것과 이어서 읽는 법, 새해에 쓰는 방법, 올해의 카드 계산법까지 정리했어요.",
    heading: "새해에 이 배열을 쓰는 방법",
    steps: [
      "뽑기 전에 지난 한 해에서 기억하고 싶은 일 하나, 내려놓고 싶은 일 하나를 적어요.",
      "뽑은 달부터 열두 달에 한 장씩이고, 열두 달이 지나야 다시 뽑을 수 있어요. 1월부터 12월까지 맞추고 싶다면 1월에 뽑으세요.",
      "메이저 카드가 나온 달을 달력에 표시하고, 그달에는 일정을 조금 줄여요.",
      "가장 많이 나온 슈트를 세어 봐요. 완드는 행동, 컵은 감정, 소드는 생각, 펜타클은 일상과 돈이에요. 한 해의 주제로 삼을 수 있어요.",
      "매달 첫날 그달의 카드를 다시 보고 한 줄 적어요. 연말에는 처음부터 다시 읽어 보세요.",
    ],
    card: "{year}년 올해의 카드: {card}",
    about: "연도의 숫자를 더하면 {sum}. 메이저 아르카나 {n}번 ‘{card}’에 해당하고, 키워드는 {words}예요. 흔히 쓰는 계산법이고 그해의 일을 예고하지는 않아요. 나만의 주제를 정하는 데 써 보세요.",
  },
};
