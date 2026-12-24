import { signDates } from "../lib/zodiac.ts";
import type { Locale } from "./config.ts";

/** 星座页的文字。只在服务端引用 */
type ZodiacCopy = {
  /** 搜索结果里的标题和说明 */
  title: string;
  description: string;
  elements: [fire: string, earth: string, air: string, water: string];
  modes: [cardinal: string, fixed: string, mutable: string];
  week: string;
  theme: string;
  step: string;
  /** 星体和它这周落在的生活领域 */
  star: string;
  /** 周中换了星座：后面要去的，和前面待过的 */
  starMoves: string;
  starBefore: string;
  newMoon: string;
  fullMoon: string;
  begins: string;
  ends: string;
  moonDays: string;
  weekNote: string;
  traits: string;
  misread: string;
  love: string;
  people: string;
  work: string;
  money: string;
  tired: string;
  withThem: string;
  question: string;
  when: string;
  whenText: string;
  whenNow: string;
  cusp: string;
  cuspYear: string;
  cuspGo: string;
  cuspRange: string;
  cuspBad: string;
  cuspNote: string;
  chart: string;
  match: string;
  sky: string;
  others: string;
  weekly: string;
};

export const zodiacCopy: Record<Locale, ZodiacCopy> = {
  "zh-Hans": {
    title: "{sign}的性格和本周运势（{range}）",
    description: "{sign}的性格、恋爱、工作、用钱习惯，以及怎么和{sign}的人相处。本周运势按真实的行星位置写成，每周更新，还能查太阳进入{sign}的准确时间。",
    elements: ["火象", "土象", "风象", "水象"],
    modes: ["开创", "固定", "变动"],
    week: "{sign}的本周运势",
    theme: "本周重点：{area}",
    step: "这周可以试的一步",
    star: "{star}在“{area}”",
    starMoves: "{time} 起移到{sign}，落在“{area}”。",
    starBefore: "{time} 之前在{sign}，落在“{area}”。",
    newMoon: "{time} {sign}新月，落在你的“{area}”。适合定一件想开始的小事。",
    fullMoon: "{time} {sign}满月，落在你的“{area}”。适合看看哪件事可以收尾。",
    begins: "{time} {star}开始逆行。相关的事放慢一点，多确认一次。",
    ends: "{time} {star}结束逆行。之前卡住的事，可以重新拿出来。",
    moonDays: "这周的月亮",
    weekNote: "写法是把{sign}当作第 1 宫，看这周太阳、月亮和行星走到哪一宫。行星的位置是算出来的，解读供娱乐和自我探索。",
    traits: "{sign}的性格",
    misread: "常见的误解",
    love: "恋爱里的{sign}",
    people: "和朋友相处",
    work: "工作",
    money: "用钱的习惯",
    tired: "累的时候",
    withThem: "怎么和{sign}的人相处",
    question: "问问自己",
    when: "{sign}是几月几日到几月几日",
    whenText: "常用的日期表是 {range}。太阳进入{sign}的时刻每年差几个小时，所以交界的那天要看年份和时间。",
    whenNow: "这一次是 {from} 到 {to}。",
    cusp: "查出生那年的交界时间",
    cuspYear: "出生年份（公历）",
    cuspGo: "查一下",
    cuspRange: "{from} 到 {to}",
    cuspBad: "请输入 1900 到 2100 之间的年份。",
    cuspNote: "生日正好在交界那天，可以用出生时间和地点查星盘，看太阳在哪个星座。",
    chart: "用星盘查太阳星座",
    match: "看星座配对",
    sky: "今天月亮在哪个星座",
    others: "其他星座",
    weekly: "点开看性格和本周运势",
  },
  ja: {
    title: "{sign}の性格と今週の運勢（{range}生まれ）",
    description: "{sign}の性格、恋愛、仕事、お金の使い方と、{sign}の人との付き合い方。今週の運勢は実際の星の動きをもとに毎週更新。{sign}が始まる正確な日時も、生まれ年ごとに調べられます。",
    elements: ["火のサイン", "地のサイン", "風のサイン", "水のサイン"],
    modes: ["活動のサイン", "不動のサイン", "柔軟のサイン"],
    week: "{sign}の今週の運勢",
    theme: "今週のテーマ：{area}",
    step: "今週ためしてみること",
    star: "{star}は「{area}」に",
    starMoves: "{time} から{sign}に移り、「{area}」へ。",
    starBefore: "{time} までは{sign}にいて、「{area}」に。",
    newMoon: "{time} に{sign}の新月。あなたの「{area}」で、始めたい小さなことをひとつ決めるのに向いています。",
    fullMoon: "{time} に{sign}の満月。あなたの「{area}」で、ひと区切りつけられることを見直してみて。",
    begins: "{time} に{star}の逆行が始まります。関係することはゆっくり、確認をひとつ多めに。",
    ends: "{time} に{star}の逆行が終わります。止まっていたことを、もう一度動かしてみて。",
    moonDays: "今週の月",
    weekNote: "{sign}を第1ハウスとして、今週の太陽、月、惑星がどのハウスを通るかから書いています。星の位置は計算によるもの、読み方は楽しみと自分をふり返るためのものです。",
    traits: "{sign}の性格",
    misread: "誤解されやすいところ",
    love: "{sign}の恋愛",
    people: "人づきあい",
    work: "仕事",
    money: "お金の使い方",
    tired: "疲れたとき",
    withThem: "{sign}の人との付き合い方",
    question: "自分への問い",
    when: "{sign}はいつからいつまで？",
    whenText: "よく使われる日付表では {range} です。太陽が{sign}に入る時刻は年によって数時間ずれるため、境目の日は生まれた年と時刻で変わります。",
    whenNow: "今回は {from} から {to} までです。",
    cusp: "生まれ年の境目を調べる",
    cuspYear: "生まれた年（西暦）",
    cuspGo: "調べる",
    cuspRange: "{from} から {to} まで",
    cuspBad: "1900年から2100年までの西暦で入力してください。",
    cuspNote: "境目の日に生まれた人は、生まれた時刻と場所をホロスコープに入れると、太陽の星座がわかります。",
    chart: "ホロスコープで調べる",
    match: "星座の相性を見る",
    sky: "今日の月星座を見る",
    others: "ほかの星座",
    weekly: "星座を選ぶと、性格と今週の運勢が読めます",
  },
  en: {
    title: "{sign} Personality and Weekly Horoscope ({range})",
    description: "{sign} personality, love, work and money habits, and how to get along with {sign} people. The weekly horoscope follows real planet positions and is updated every week.",
    elements: ["Fire sign", "Earth sign", "Air sign", "Water sign"],
    modes: ["Cardinal sign", "Fixed sign", "Mutable sign"],
    week: "{sign} this week",
    theme: "Focus: {area}",
    step: "One thing to try this week",
    star: "{star}: {area}",
    starMoves: "Moves into {sign} on {time}, your area of {area}.",
    starBefore: "In {sign} until {time}, your area of {area}.",
    newMoon: "New moon in {sign} on {time}, in your area of {area}. A good moment to choose one small thing to begin.",
    fullMoon: "Full moon in {sign} on {time}, in your area of {area}. See what you can bring to a close.",
    begins: "{star} turns retrograde on {time}. Take related matters slowly and check once more.",
    ends: "{star} ends its retrograde on {time}. Pick up what was stuck.",
    moonDays: "The Moon this week",
    weekNote: "We count {sign} as the first house and look at which houses the Sun, Moon and planets pass through this week. The positions are calculated; the reading is for enjoyment and self-reflection.",
    traits: "{sign} personality",
    misread: "Often misunderstood",
    love: "{sign} in love",
    people: "Friends and people",
    work: "Work",
    money: "Money habits",
    tired: "When tired",
    withThem: "Getting along with {sign} people",
    question: "A question for you",
    when: "When does {sign} start and end?",
    whenText: "The usual table says {range}. The Sun enters {sign} a few hours earlier or later each year, so on the first and last day your birth year and time matter.",
    whenNow: "This time it runs from {from} to {to}.",
    cusp: "Check the boundary for a birth year",
    cuspYear: "Birth year",
    cuspGo: "Check",
    cuspRange: "{from} to {to}",
    cuspBad: "Enter a year between 1900 and 2100.",
    cuspNote: "If you were born on a boundary day, enter your birth time and place in the birth chart to see your Sun sign.",
    chart: "Open the birth chart",
    match: "Compare two signs",
    sky: "See today’s Moon sign",
    others: "Other signs",
    weekly: "Choose a sign to read its personality and this week",
  },
  ko: {
    title: "{sign} 성격과 이번 주 운세 ({range})",
    description: "{sign}의 성격, 연애, 일, 돈 쓰는 습관, {sign} 사람과 잘 지내는 법을 정리했어요. 이번 주 운세는 실제 행성 위치를 바탕으로 매주 바뀌고, {sign}가 시작되는 정확한 시각도 찾을 수 있어요.",
    elements: ["불의 별자리", "흙의 별자리", "공기의 별자리", "물의 별자리"],
    modes: ["시작형", "유지형", "변화형"],
    week: "{sign} 이번 주 운세",
    theme: "이번 주 주제: {area}",
    step: "이번 주에 해 볼 한 가지",
    star: "{star}: {area}",
    starMoves: "{time}부터 {sign}로 옮겨 ‘{area}’ 영역에 들어가요.",
    starBefore: "{time}까지는 {sign}에 있어 ‘{area}’ 영역에 있어요.",
    newMoon: "{time}에 {sign} 신월이 떠요. 나의 ‘{area}’에서 시작하고 싶은 작은 일을 하나 정해 보세요.",
    fullMoon: "{time}에 {sign} 보름달이 떠요. 나의 ‘{area}’에서 매듭지을 일을 살펴보세요.",
    begins: "{time}에 {star} 역행이 시작돼요. 관련된 일은 천천히, 한 번 더 확인하세요.",
    ends: "{time}에 {star} 역행이 끝나요. 멈춰 있던 일을 다시 꺼내 보세요.",
    moonDays: "이번 주의 달",
    weekNote: "{sign}를 1하우스로 두고, 이번 주 태양과 달, 행성이 어느 하우스를 지나는지로 썼어요. 위치는 계산한 것이고, 풀이는 재미와 나를 돌아보는 데 쓰세요.",
    traits: "{sign} 성격",
    misread: "오해받기 쉬운 점",
    love: "{sign}의 연애",
    people: "사람 사이에서",
    work: "일",
    money: "돈 쓰는 습관",
    tired: "지쳤을 때",
    withThem: "{sign} 사람과 잘 지내는 법",
    question: "나에게 묻기",
    when: "{sign}는 언제부터 언제까지?",
    whenText: "흔히 쓰는 날짜표로는 {range}예요. 태양이 {sign}에 들어가는 시각은 해마다 몇 시간씩 달라서, 경계에 있는 날은 태어난 해와 시각에 따라 바뀌어요.",
    whenNow: "이번에는 {from}부터 {to}까지예요.",
    cusp: "태어난 해의 경계 찾기",
    cuspYear: "태어난 해(서기)",
    cuspGo: "찾기",
    cuspRange: "{from}부터 {to}까지",
    cuspBad: "1900년부터 2100년 사이의 연도를 입력하세요.",
    cuspNote: "경계에 있는 날 태어났다면 출생 차트에 태어난 시각과 장소를 넣어 태양 별자리를 확인하세요.",
    chart: "출생 차트로 찾기",
    match: "별자리 궁합 보기",
    sky: "오늘의 달 별자리 보기",
    others: "다른 별자리",
    weekly: "별자리를 고르면 성격과 이번 주 운세를 볼 수 있어요",
  },
};

const DASH: Record<Locale, string> = { "zh-Hans": "～", ja: "〜", en: " – ", ko: "~" };

/** 固定日期表里的起止日期：3月21日〜4月19日；short 时写成 3/21〜4/19（英文没有这种写法） */
export function dateRange(index: number, locale: Locale, short = false): string {
  const format = new Intl.DateTimeFormat(locale, { month: locale === "en" ? "short" : short ? "numeric" : "long", day: "numeric", timeZone: "UTC" });
  const { from, to } = signDates(index);
  return `${format.format(from)}${DASH[locale]}${format.format(to)}`;
}
