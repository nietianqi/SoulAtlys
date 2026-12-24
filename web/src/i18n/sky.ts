import type { Locale } from "./config.ts";

/** 天象页的文字。只在服务端引用，要用到的几句再传给浏览器。天文事实和占卜的说法分开写 */
type SkyCopy = {
  today: { title: string; description: string };
  phases: { name: string; title: string; description: string };
  retro: { title: string; description: string };
  moonIn: string;
  until: string;
  /** 新月、蛾眉月、上弦、盈凸月、满月、亏凸月、下弦、残月 */
  phase: [string, string, string, string, string, string, string, string];
  lit: string;
  shifts: string;
  to: string;
  nextNew: string;
  nextFull: string;
  toPhases: string;
  backNow: string;
  backNone: string;
  backUntil: string;
  toRetro: string;
  guide: string;
  guideNote: string;
  own: string;
  ownNote: string;
  zone: string;
  method: string;
  methodText: string;
  fun: string;
  phasesLead: string;
  newMoon: string;
  newMoonText: string;
  fullMoon: string;
  fullMoonText: string;
  year: string;
  date: string;
  moon: string;
  sign: string;
  inSign: string;
  mercuryYes: string;
  mercuryNo: string;
  mercury: string;
  others: string;
  begins: string;
  ends: string;
  span: string;
  what: string;
  whatText: string;
  doing: string;
  tips: string[];
  calm: string;
  /** 水星到冥王星，逆行时可以回头看的事 */
  themes: [string, string, string, string, string, string, string, string];
  signPages: string;
};

export const skyCopy: Record<Locale, SkyCopy> = {
  "zh-Hans": {
    today: {
      title: "今天月亮在哪个星座：换座时间和月相",
      description: "看看月亮现在在哪个星座、几点几分移到下一个星座，今天是什么月相，哪些行星正在逆行。时间按真实天象计算，另外写了月亮在十二星座时适合怎么过。",
    },
    phases: {
      name: "新月满月日历",
      title: "{y} 年和 {n} 年新月满月时间表",
      description: "今年和明年每一次新月、满月的日期、时刻和所在星座。时间按真实天象计算，自动换成你所在的时区，也写了新月和满月时可以做的小事。",
    },
    retro: {
      title: "水星逆行时间表 {y}～{n}：现在逆行吗",
      description: "现在水星逆行了吗？这里有今年和明年水星逆行的开始和结束时间，以及金星、火星到冥王星的逆行日期。也说明逆行是怎么回事，这段时间可以怎么过。",
    },
    moonIn: "月亮在{sign}",
    until: "{time} 移到{sign}",
    phase: ["新月", "蛾眉月", "上弦月", "盈凸月", "满月", "亏凸月", "下弦月", "残月"],
    lit: "照亮约 {n}%",
    shifts: "接下来几次换星座",
    to: "移到{sign}",
    nextNew: "下一次新月",
    nextFull: "下一次满月",
    toPhases: "看全年的新月和满月",
    backNow: "正在逆行的行星",
    backNone: "现在没有行星逆行。",
    backUntil: "{star}，到 {time}",
    toRetro: "看水星逆行时间表",
    guide: "月亮在各个星座时，适合怎么过",
    guideNote: "月亮大约两天半换一个星座。占星里用它看日常的情绪和节奏。",
    own: "我的月亮星座",
    ownNote: "这一页说的是今天的月亮。想知道自己出生时月亮在哪个星座，可以用星盘查。",
    zone: "时间按{zone}显示。",
    method: "时间是怎么算的",
    methodText: "按从地球看到的月亮和行星的位置计算，黄道从春分点开始，每 30 度一个星座，和西洋占星的历表一样。我们和美国宇航局喷气推进实验室的历表核对过 2026 到 2027 年：新月、满月和月亮换星座的时刻相差不到 1 分钟，水星逆行的开始和结束相差不到 5 分钟。",
    fun: "日期和时刻是天文计算的结果。适合怎么过，是占星的说法，供娱乐和自我探索。",
    phasesLead: "新月是月亮和太阳在同一个方向，满月是在正对面，大约每 29.5 天一轮。",
    newMoon: "新月",
    newMoonText: "占星里把新月看作开始。写下这个月想做的一件事就够了，越小越容易做到。",
    fullMoon: "满月",
    fullMoonText: "占星里把满月看作一段事情的收尾。看看哪件事已经做到，哪件事可以放下。",
    year: "{y} 年",
    date: "日期和时间",
    moon: "月相",
    sign: "星座",
    inSign: "在{sign}",
    mercuryYes: "水星正在逆行，到 {to} 结束。",
    mercuryNo: "水星现在没有逆行。下一次是 {from} 到 {to}。",
    mercury: "水星逆行的时间",
    others: "其他行星的逆行",
    begins: "开始",
    ends: "结束",
    span: "从{a}到{b}",
    what: "逆行是怎么回事",
    whatText: "从地球看过去，行星有时像在往回走。这是因为地球和它绕太阳的快慢不同，就像超车时旁边的车看起来在后退。行星并没有真的倒着走。水星一年大约有三次，每次三周左右。",
    doing: "这段时间可以怎么过",
    tips: ["重要的消息和文件，发出去之前再看一遍。", "约好的时间和地点，用文字确认一次。", "出门多留十分钟。", "把没写完、没谈完的事拿出来，接着做完。"],
    calm: "没有证据说明逆行会带来坏事。该签的合同、该搬的家、该看的病，都不用因为它往后拖。",
    themes: ["说话、写字和出行", "感情和喜欢的东西", "行动和脾气", "学习和成长的方向", "责任和界限", "习惯里想改变的地方", "期待和现实的距离", "放不下的事"],
    signPages: "看十二星座的本周运势",
  },
  ja: {
    today: {
      title: "今日の月星座｜月が星座を移る時刻と月の満ち欠け",
      description: "いま月がどの星座にあり、何時何分に次の星座へ移るのか。今日の月の満ち欠けと、逆行中の惑星もわかります。時刻は実際の星の動きから計算。12星座ごとの過ごし方も。",
    },
    phases: {
      name: "新月・満月カレンダー",
      title: "新月・満月カレンダー {y}年・{n}年｜星座と時刻",
      description: "今年と来年の新月と満月の日付、時刻、星座の一覧です。時刻は実際の星の動きから計算し、お住まいの時間帯で表示します。新月と満月の過ごし方も短くまとめました。",
    },
    retro: {
      title: "水星逆行はいつからいつまで？{y}年・{n}年の一覧",
      description: "いま水星は逆行している？今年と来年の水星逆行の開始と終了の日時、金星や火星から冥王星までの逆行の期間をまとめました。逆行とは何か、その間の過ごし方もわかります。",
    },
    moonIn: "月は{sign}にいます",
    until: "{time} に{sign}へ移ります",
    phase: ["新月", "三日月ごろの月", "上弦の月", "満ちていく月", "満月", "欠けていく月", "下弦の月", "有明の月"],
    lit: "明るい部分 約{n}%",
    shifts: "このあと月が星座を移る時刻",
    to: "{sign}へ",
    nextNew: "次の新月",
    nextFull: "次の満月",
    toPhases: "1年分の新月と満月を見る",
    backNow: "いま逆行している惑星",
    backNone: "いま逆行している惑星はありません。",
    backUntil: "{star}　{time} まで",
    toRetro: "水星逆行の期間を見る",
    guide: "月がいる星座ごとの過ごし方",
    guideNote: "月は約2日半で次の星座へ移ります。占星術では、日々の気分やリズムを見る手がかりにします。",
    own: "自分の月星座を知りたいとき",
    ownNote: "このページは今日の月の話です。生まれたときの月の星座は、ホロスコープで調べられます。",
    zone: "時刻は{zone}です。",
    method: "時刻の計算について",
    methodText: "地球から見た月と惑星の位置を計算し、春分点から30度ずつ星座を分けています。西洋占星術の天文暦と同じ数え方です。2026年から2027年の分をNASAジェット推進研究所の暦と比べ、新月・満月と月の移動の時刻は1分以内、水星逆行の始まりと終わりは5分以内の差であることを確かめました。",
    fun: "日付と時刻は天文計算の結果です。過ごし方は占星術の考え方で、楽しみと自分をふり返るためのものです。",
    phasesLead: "新月は月が太陽と同じ方向に、満月は反対側に来るときです。およそ29.5日でひとめぐりします。",
    newMoon: "新月",
    newMoonText: "占星術では始まりのとき。今月やってみたいことを、ひとつだけ書いてみましょう。小さいほど続きます。",
    fullMoon: "満月",
    fullMoonText: "占星術では区切りのとき。できたことをひとつ数え、手放してよいことをひとつ選んでみましょう。",
    year: "{y}年",
    date: "日時",
    moon: "月",
    sign: "星座",
    inSign: "{sign}",
    mercuryYes: "水星はいま逆行中です。{to} に終わります。",
    mercuryNo: "水星はいま逆行していません。次は {from} から {to} までです。",
    mercury: "水星逆行の期間",
    others: "ほかの惑星の逆行",
    begins: "始まり",
    ends: "終わり",
    span: "{a}から{b}",
    what: "逆行とは",
    whatText: "地球から見ると、惑星が後ろへ戻っていくように見える時期があります。地球と惑星では太陽を回る速さが違うために起こる見かけの動きで、追い越した車が下がって見えるのと似ています。実際に逆向きに進むわけではありません。水星は1年に3回ほど、1回につき約3週間です。",
    doing: "この時期の過ごし方",
    tips: ["大事な連絡や書類は、送る前にもう一度読む。", "約束の日時と場所を、文字で確かめておく。", "移動には10分の余裕をもつ。", "途中で止まっていたことを、ひとつ終わらせる。"],
    calm: "逆行が悪いことを引き起こすという根拠はありません。契約、引っ越し、通院などを、逆行を理由に先延ばしにする必要はありません。",
    themes: ["連絡、書類、移動", "恋愛と好きなもの", "行動と怒り", "学びと広げたい方向", "責任と境界線", "変えたい習慣", "理想と現実の差", "手放せないこと"],
    signPages: "12星座の今週の運勢を見る",
  },
  en: {
    today: {
      title: "Moon Sign Today: When the Moon Changes Sign",
      description: "See which sign the Moon is in now, the exact time it moves to the next sign, today’s moon phase and which planets are retrograde. Calculated from real positions.",
    },
    phases: {
      name: "New and full moons",
      title: "New Moon and Full Moon Calendar {y}–{n}",
      description: "Dates, times and zodiac signs for every new moon and full moon this year and next, shown in your own time zone, with one small thing to do at each.",
    },
    retro: {
      title: "Is Mercury Retrograde? Dates for {y} and {n}",
      description: "Check whether Mercury is retrograde now, with start and end times for this year and next, plus dates for Venus through Pluto and what retrograde really means.",
    },
    moonIn: "The Moon is in {sign}",
    until: "Moves into {sign} on {time}",
    phase: ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"],
    lit: "About {n}% lit",
    shifts: "Next sign changes",
    to: "Into {sign}",
    nextNew: "Next new moon",
    nextFull: "Next full moon",
    toPhases: "See the full year of moons",
    backNow: "Planets in retrograde now",
    backNone: "No planet is retrograde right now.",
    backUntil: "{star}, until {time}",
    toRetro: "See Mercury retrograde dates",
    guide: "How to spend the day by Moon sign",
    guideNote: "The Moon changes sign about every two and a half days. Astrology uses it to read everyday mood and rhythm.",
    own: "Your own Moon sign",
    ownNote: "This page is about today’s Moon. To find the Moon’s sign at your birth, use the birth chart.",
    zone: "Times are in {zone}.",
    method: "How the times are calculated",
    methodText: "We calculate the positions of the Moon and planets as seen from Earth and divide the zodiac into 30-degree signs from the March equinox point, as Western astrology tables do. For 2026 and 2027 we compared the results with NASA’s Jet Propulsion Laboratory: new and full moons and the Moon’s sign changes agree within one minute, and the start and end of Mercury retrograde within five.",
    fun: "Dates and times are astronomy. How to spend the day is astrology, for enjoyment and self-reflection.",
    phasesLead: "At new moon the Moon is in the same direction as the Sun; at full moon it is opposite. One round takes about 29.5 days.",
    newMoon: "New moon",
    newMoonText: "In astrology, a beginning. Write down one thing you want to do this month. The smaller it is, the easier it is to keep.",
    fullMoon: "Full moon",
    fullMoonText: "In astrology, a point of completion. Count one thing you have done, and choose one you can let go.",
    year: "{y}",
    date: "Date and time",
    moon: "Moon",
    sign: "Sign",
    inSign: "in {sign}",
    mercuryYes: "Yes. Mercury is retrograde until {to}.",
    mercuryNo: "No. Mercury is not retrograde now. The next one runs from {from} to {to}.",
    mercury: "Mercury retrograde dates",
    others: "Other planets",
    begins: "Starts",
    ends: "Ends",
    span: "{a} to {b}",
    what: "What retrograde means",
    whatText: "Seen from Earth, a planet sometimes appears to move backwards. It happens because Earth and the planet circle the Sun at different speeds, much as a car you overtake seems to slide back. The planet never really reverses. Mercury does this about three times a year, for around three weeks each time.",
    doing: "What to do with this time",
    tips: ["Read important messages and documents once more before you send them.", "Confirm the date and place of plans in writing.", "Allow ten extra minutes for travel.", "Pick up one thing you left unfinished and complete it."],
    calm: "There is no evidence that a retrograde causes bad events. You do not need to put off a contract, a move or a doctor’s visit because of it.",
    themes: ["messages, paperwork and travel", "love and what you enjoy", "action and anger", "learning and where to grow", "responsibility and limits", "habits you want to change", "the gap between hopes and reality", "what is hard to let go"],
    signPages: "See this week for each sign",
  },
  ko: {
    today: {
      title: "오늘의 달 별자리: 달이 옮겨 가는 시각과 달 모양",
      description: "지금 달이 어느 별자리에 있고 몇 시 몇 분에 다음 별자리로 가는지, 오늘의 달 모양과 역행 중인 행성을 확인하세요. 시각은 실제 천체 위치로 계산해요. 별자리별 보내는 법도 있어요.",
    },
    phases: {
      name: "신월·보름달 달력",
      title: "{y}년·{n}년 신월과 보름달 날짜, 시각, 별자리",
      description: "올해와 내년의 신월(삭)과 보름달 날짜, 시각, 별자리를 모았어요. 실제 천체 위치로 계산해 내가 있는 곳의 시간으로 보여 주고, 그날 해 볼 작은 일도 적었어요.",
    },
    retro: {
      title: "수성 역행 기간 {y}년·{n}년: 지금 역행 중일까",
      description: "지금 수성은 역행 중일까요? 올해와 내년 수성 역행의 시작과 끝 시각, 금성부터 명왕성까지의 역행 기간을 모았어요. 역행이 무엇인지, 그동안 어떻게 보내면 좋은지도 알려 드려요.",
    },
    moonIn: "달은 {sign}에 있어요",
    until: "{time}에 {sign}로 옮겨 가요",
    phase: ["신월(삭)", "초승달", "상현달", "차오르는 달", "보름달", "기우는 달", "하현달", "그믐달"],
    lit: "밝은 부분 약 {n}%",
    shifts: "다음에 별자리를 옮기는 시각",
    to: "{sign}로",
    nextNew: "다음 신월(삭)",
    nextFull: "다음 보름달",
    toPhases: "1년 치 달 달력 보기",
    backNow: "지금 역행 중인 행성",
    backNone: "지금 역행 중인 행성은 없어요.",
    backUntil: "{star}, {time}까지",
    toRetro: "수성 역행 기간 보기",
    guide: "달이 있는 별자리별 보내는 법",
    guideNote: "달은 약 이틀 반마다 별자리를 옮겨요. 점성술에서는 매일의 기분과 리듬을 보는 실마리로 써요.",
    own: "나의 달 별자리",
    ownNote: "이 페이지는 오늘의 달 이야기예요. 태어날 때 달이 있던 별자리는 출생 차트에서 찾을 수 있어요.",
    zone: "시각은 {zone}예요.",
    method: "시각을 계산하는 방법",
    methodText: "지구에서 본 달과 행성의 위치를 계산하고, 춘분점부터 30도씩 별자리를 나눠요. 서양 점성술의 천문력과 같은 방식이에요. 2026년부터 2027년까지를 NASA 제트추진연구소의 자료와 비교해, 신월과 보름달, 달이 별자리를 옮기는 시각은 1분 이내, 수성 역행의 시작과 끝은 5분 이내로 맞는 것을 확인했어요.",
    fun: "날짜와 시각은 천문 계산 결과예요. 보내는 법은 점성술의 이야기로, 재미와 나를 돌아보는 데 쓰세요.",
    phasesLead: "신월은 달이 태양과 같은 방향에, 보름달은 반대쪽에 올 때예요. 약 29.5일마다 되풀이돼요.",
    newMoon: "신월(삭)",
    newMoonText: "점성술에서는 시작의 때예요. 이번 달에 해 보고 싶은 일을 하나만 적어 보세요. 작을수록 이어 가기 쉬워요.",
    fullMoon: "보름달",
    fullMoonText: "점성술에서는 매듭짓는 때예요. 해낸 일을 하나 세어 보고, 내려놓아도 될 일을 하나 골라 보세요.",
    year: "{y}년",
    date: "날짜와 시각",
    moon: "달",
    sign: "별자리",
    inSign: "{sign}",
    mercuryYes: "지금 수성은 역행 중이에요. {to}에 끝나요.",
    mercuryNo: "지금 수성은 역행하지 않아요. 다음은 {from}부터 {to}까지예요.",
    mercury: "수성 역행 기간",
    others: "다른 행성의 역행",
    begins: "시작",
    ends: "끝",
    span: "{a}에서 {b}",
    what: "역행이란",
    whatText: "지구에서 보면 행성이 뒤로 가는 것처럼 보일 때가 있어요. 지구와 행성이 태양을 도는 빠르기가 달라서 생기는 겉보기 움직임으로, 앞지른 차가 뒤로 밀려나 보이는 것과 비슷해요. 실제로 거꾸로 가는 것은 아니에요. 수성은 1년에 세 번쯤, 한 번에 약 3주예요.",
    doing: "이 시기를 보내는 법",
    tips: ["중요한 연락과 서류는 보내기 전에 한 번 더 읽기.", "약속한 날짜와 장소를 글로 확인하기.", "이동할 때는 10분 더 여유 두기.", "멈춰 있던 일 하나를 마저 끝내기."],
    calm: "역행이 나쁜 일을 일으킨다는 근거는 없어요. 계약이나 이사, 병원 가는 일을 역행 때문에 미룰 필요는 없어요.",
    themes: ["연락, 서류, 이동", "연애와 좋아하는 것", "행동과 화", "배움과 넓히고 싶은 방향", "책임과 경계", "바꾸고 싶은 습관", "이상과 현실의 거리", "내려놓지 못한 일"],
    signPages: "열두 별자리의 이번 주 운세 보기",
  },
};
