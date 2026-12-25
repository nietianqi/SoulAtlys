import type { Locale } from "./config";

/** 搜索结果里显示的标题和说明。只在服务端引用，不进浏览器的脚本包。写用户会搜的词，不写页面做不到的事 */
type Copy = { title: string; description: string };
export const SEO_PATHS = ["", "/explore", "/tarot/daily", "/tarot/guide", "/zodiac", "/match", "/chart", "/numerology", "/lot", "/astro-dice", "/lenormand", "/wheel", "/answer-book", "/pair", "/love", "/japan", "/library"] as const;
export type SeoPath = (typeof SEO_PATHS)[number];

export const seo: Record<Locale, Record<SeoPath, Copy>> = {
  "zh-Hans": {
    "": {
      title: "心屿 SoulAtlys：每日塔罗、星座和心理测评",
      description: "每天免费抽一张塔罗牌，看看星座和今天的提示，做一份了解自己的心理测评，也可以写下只有自己看得到的心事。占卜供娱乐和自我探索，测评不是诊断。",
    },
    "/explore": {
      title: "占卜玩法和心理测评一览",
      description: "塔罗、星座、生命灵数、占星骰子，以及依恋关系、人际边界、大五人格等心理测评，都从这里开始。占卜供娱乐和自我探索，测评不是诊断。",
    },
    "/tarot/daily": {
      title: "塔罗牌在线抽牌：免费抽一张每日塔罗牌",
      description: "选感情、人际、工作或自己，从 78 张塔罗牌里抽一张，看看牌面的意思和今天可以问自己的一个问题。每天免费一张，不用登录，也写了怎么抽、怎么看正位和逆位。",
    },
    "/tarot/guide": {
      title: "塔罗牌含义：78 张牌的牌义和关键词",
      description: "22 张大阿尔卡那和 56 张小阿尔卡那的画面说明、关键词，以及在感情、人际、工作和自我四方面的解读。可以按牌组查找，也可以做认牌练习。",
    },
    "/zodiac": {
      title: "十二星座的性格和本周运势",
      description: "十二星座的性格、恋爱、工作和相处建议，还有每周更新的运势。不确定自己的星座，填生日的月和日就能查。不用登录，不限次数。",
    },
    "/match": {
      title: "星座配对：两个星座怎么相处",
      description: "选你和对方的星座，看看作为恋人、朋友、同事或家人时的相处节奏和可以留意的地方。只看两个星座，不需要对方的生日。",
    },
    "/chart": {
      title: "免费星盘查询：上升星座、月亮星座和双人合盘",
      description: "填出生日期、当地时间和出生地，算出上升星座、月亮星座、金星星座等十颗行星的位置和宫位，也可以两个人合盘看相位。免费，不用登录，计算在你的设备上完成，出生资料不上传。",
    },
    "/numerology": {
      title: "生命灵数计算：查询你的数字和含义",
      description: "输入生日，一步步算出你的生命灵数，再看 1 到 9 以及 11、22、33 各代表什么。附两个计算例子，计算在你的设备上完成。",
    },
    "/lot": {
      title: "在线抽签：今日一签和恋爱签",
      description: "每天抽一支签，看看愿望、人际、工作和感情的提示，以及今天可以做的一小步。签文是原创的，供娱乐参考。",
    },
    "/astro-dice": {
      title: "占星骰子符号对照表：36 个面的含义和在线掷骰",
      description: "行星、星座、宫位三枚占星骰子，36 个面的符号和意思都列在这里。也可以直接在线掷一次，按主题、做法、场景的顺序读结果。免费，不限次数。",
    },
    "/lenormand": {
      title: "雷诺曼在线抽牌：免费，附 36 张牌的含义",
      description: "每天免费抽一组两张雷诺曼牌，主题牌加提示牌，连起来读。36 张牌的图案、感情和工作里的意思都列在这里，还讲了两张牌怎么连、和塔罗有什么不同。",
    },
    "/wheel": {
      title: "转盘决定器：今天吃什么，转一下就定",
      description: "在线转盘，点一下就有“今天吃什么”“喝什么”“周末做什么”“要不要”的现成选项，也可以自己写 2 到 6 个。每个选项机会一样，不用登录，选项不上传，离开就清空。",
    },
    "/answer-book": {
      title: "答案之书在线翻页：免费翻一句今天的答案",
      description: "心里想一个问题，翻开一页，读到的那句话就是今天的答案。不用登录，也不用写出问题，每天可以翻 3 次。200 句话都是原创，供娱乐和自我反思。",
    },
    "/pair": {
      title: "双人关系测评：情侣、朋友、家人各答一份",
      description: "两个人各自回答 18 题，看看在说话、陪伴、空间、和好、钱这几件事上哪里像、哪里不一样，再挑一件小事一起试。不打分，也不判断合不合适。",
    },
    "/love": {
      title: "恋爱烦恼怎么办：单身、暧昧、冷战、分手",
      description: "把常见的恋爱处境分成十类，每一条都先分清看到的和猜的，再给一句可以说的话或一件可以做的事。不替你猜对方的心思，也不预测结果。",
    },
    "/japan": {
      title: "在日本生活的烦恼：孤独、职场、日语、跨国恋爱",
      description: "给在日本生活、留学、工作的人，和正在跨国恋爱的人。二十篇常见烦恼的回答，加上十二个情境，每个都有一句可以直接说的日语。",
    },
    "/library": {
      title: "知识库：牌义、星座、恋爱和在日生活",
      description: "心屿的公开内容都列在这里：每日塔罗和牌义、星座、生命灵数、恋爱里的常见处境、在日本生活的烦恼和心理测评。按主题找，不用登录就能看。",
    },
  },
  ja: {
    "": {
      title: "ソウルアトリス SoulAtlys｜毎日のタロット・星座・心理チェック",
      description: "1日1枚の無料タロット、12星座、自分を知るための心理セルフチェック。気持ちを書きとめるノートは自分だけに見えます。占いは楽しみと自分をふり返るためのもので、チェックは診断ではありません。",
    },
    "/explore": {
      title: "占いと心理セルフチェックの一覧",
      description: "タロット、星座、数秘術、アストロダイスなどの占いと、愛着スタイル、人との境界線、ビッグファイブなどのセルフチェックをまとめています。占いは楽しみとしてどうぞ。チェックは診断ではありません。",
    },
    "/tarot/daily": {
      title: "今日のタロット占い 無料｜ワンオラクルで1枚引く",
      description: "恋愛、人間関係、仕事、自分からテーマを選び、78枚のタロットから1枚を引くワンオラクルです。カードの意味と、今日の自分への問いを読めます。1日1枚、無料、登録なし。",
    },
    "/tarot/guide": {
      title: "タロットカードの意味一覧｜78枚のキーワード",
      description: "大アルカナ22枚と小アルカナ56枚の絵柄、キーワード、恋愛・人間関係・仕事・自分についての意味をまとめました。スートごとに探せて、カードを覚える練習もできます。",
    },
    "/zodiac": {
      title: "12星座の性格と今週の運勢",
      description: "12星座それぞれの性格、恋愛、仕事、付き合い方のヒントと、毎週更新の運勢。自分の星座がわからないときは、誕生日の月と日から調べられます。登録なし、回数制限なし。",
    },
    "/match": {
      title: "星座の相性占い 無料｜恋人・友だち・同僚・家族",
      description: "あなたと相手の星座を選ぶと、恋人、友だち、同僚、家族として、どんなペースで付き合うと心地よいか、どこに気をつけたいかがわかります。相手の誕生日は必要ありません。",
    },
    "/chart": {
      title: "ホロスコープ無料作成｜アセンダント・月星座と相性",
      description: "生年月日と出生時刻、出生地から、アセンダント、月星座、金星星座など10天体の位置とハウスを計算します。ふたりの相性のアスペクトも見られます。無料、登録なし。計算は端末の中だけで、出生データは送信しません。",
    },
    "/numerology": {
      title: "数秘術の計算｜生年月日でわかる数字と意味",
      description: "生年月日を入れると、1桁になるまで足していく計算の流れと、1〜9、11、22、33の意味がわかります。計算の例つき。計算はお使いの端末の中で行います。",
    },
    "/lot": {
      title: "無料おみくじ・恋みくじ｜1日1回オンラインで引ける",
      description: "願い事、人間関係、仕事・学び、恋愛のひとことと、今日できる小さな一歩が書かれたおみくじです。文章はすべて、楽しむために書いたオリジナルです。",
    },
    "/astro-dice": {
      title: "アストロダイス早見表｜36面の記号と意味",
      description: "天体・星座・ハウスの3つのアストロダイス、36面の記号と意味を一覧にしました。そのままオンラインで振って、テーマ、取り組み方、場面の順に読めます。無料、回数制限なし。",
    },
    "/lenormand": {
      title: "ルノルマンカード無料占い｜36枚の意味一覧",
      description: "1日1回、テーマとヒントの2枚を無料で引けます。ルノルマンカード36枚の絵柄の意味、恋愛と仕事での読み方、2枚のつなげ方、タロットとの違いもまとめました。登録なし。",
    },
    "/wheel": {
      title: "ご飯を決めるルーレット｜迷ったら回して1つに決める",
      description: "今日のごはん、飲みもの、週末の予定、「する？しない？」をすぐ回せるルーレットです。選択肢を2〜6個、自分で書くこともできます。どれも同じ確率で、登録はいりません。書いた内容は送信されません。",
    },
    "/answer-book": {
      title: "今日のひとことを開く本｜質問を思い浮かべて1ページ",
      description: "心の中で質問をひとつ思い浮かべてページを開くと、今日のひとことが出ます。質問の入力も登録もいりません。1日3回まで。200の言葉はすべてオリジナルです。",
    },
    "/pair": {
      title: "ふたりの関係チェック｜恋人・友だち・家族で18問",
      description: "それぞれが18問に答えて、話し方、一緒の時間、ひとりの時間、仲直り、お金について、似ているところと違うところを見つけます。点数や相性の判定はありません。",
    },
    "/love": {
      title: "恋愛の悩み別ヒント｜片思い・けんか・別れ・復縁",
      description: "よくある恋の場面を10のテーマに分けました。見えていることと想像を分けてから、言えるひとことや、できることを1つ紹介します。相手の気持ちを当てたり、結果を予言したりはしません。",
    },
    "/japan": {
      title: "日本で暮らす人の悩み｜孤独・職場・日本語・国際恋愛",
      description: "日本で暮らす、学ぶ、働く人と、国際恋愛をしている人へ。よくある20の悩みへの答えと12の場面を、そのまま使える日本語のひとことと一緒にまとめました。",
    },
    "/library": {
      title: "ライブラリ｜カードの意味・星座・恋愛・日本での暮らし",
      description: "ログインしなくても読めるものの目次です。毎日のタロットとカードの意味、星座、数秘術、恋の場面別のヒント、日本で暮らす人の悩み、心理セルフチェックを、テーマから探せます。",
    },
  },
  en: {
    "": {
      title: "SoulAtlys: Daily Tarot, Zodiac and Self-Reflection Quizzes",
      description: "Draw a free tarot card each day, read about your zodiac sign, take a quiz to know yourself better, and keep a private journal. Readings are for fun and reflection; quizzes are not a diagnosis.",
    },
    "/explore": {
      title: "Tarot, Astrology and Self-Reflection Quizzes",
      description: "Tarot, zodiac, numerology and astro dice, plus quizzes on attachment, boundaries and the Big Five. Readings are for entertainment, and quizzes are not a diagnosis.",
    },
    "/tarot/daily": {
      title: "One Card Tarot Reading: Free Daily Tarot Card",
      description: "Pick love, people, work or yourself, then draw one card from the full 78-card deck. Read what it means and take one question into your day. One free card a day, no sign-up.",
    },
    "/tarot/guide": {
      title: "Tarot Card Meanings: All 78 Cards",
      description: "Imagery, keywords and meanings for all 22 Major and 56 Minor Arcana cards, with notes on love, people, work and self. Browse by suit or practise recognising the cards.",
    },
    "/zodiac": {
      title: "The 12 Zodiac Signs: Traits and Weekly Horoscope",
      description: "Personality, love and work for each of the 12 signs, plus a horoscope updated every week. Not sure of your sign? Look it up by month and day. No sign-up.",
    },
    "/match": {
      title: "Zodiac Compatibility for Love, Friends and Work",
      description: "Choose two signs to see how they tend to get along as partners, friends, coworkers or family, and what to watch for. No birthday of the other person needed.",
    },
    "/chart": {
      title: "Free Birth Chart Calculator: Rising, Moon, Venus Sign",
      description: "Enter your birth date, local time and birthplace to find your rising sign, moon sign, Venus sign and all ten planets with houses. Compare two charts for synastry too. Free, no sign-up, and your birth data never leaves your device.",
    },
    "/numerology": {
      title: "Life Path Number Calculator and Meanings",
      description: "Enter your birthday to see your life path number worked out step by step, and what 1 to 9, 11, 22 and 33 stand for. The calculation runs on your own device.",
    },
    "/lot": {
      title: "Omikuji Online: Draw a Daily Fortune Slip",
      description: "Draw one fortune slip a day for a word on wishes, people, work and love, plus one small step to try. All slips are original and written for entertainment.",
    },
    "/astro-dice": {
      title: "Astrology Dice Symbols and Meanings: All 36 Faces",
      description: "Every symbol on the planet, sign and house dice, with its meaning. Roll the three dice online, then read them as what, how and where. Free, with no limit on rolls.",
    },
    "/lenormand": {
      title: "Lenormand Cards Online: Free Draw and 36 Meanings",
      description: "Draw a free pair of Lenormand cards each day, a theme and a hint. See what all 36 cards mean in love and work, how to read two cards together, and how the deck differs from tarot.",
    },
    "/wheel": {
      title: "Spin the Wheel: What to Eat, Yes or No, and More",
      description: "A free decision wheel with ready-made options for what to eat, what to drink, weekend plans and yes or no. Or type 2 to 6 choices of your own. Every option has the same chance, and nothing you type is uploaded.",
    },
    "/answer-book": {
      title: "Online Answer Book: Think of a Question, Open a Page",
      description: "Hold a question in your mind, open a page and read one line. No sign-up and nothing to type. Three pages a day from 200 original lines, for fun and reflection.",
    },
    "/pair": {
      title: "Two of Us: A Relationship Quiz for Two People",
      description: "You each answer 18 questions, then see where you're alike and where you differ in talking, time together, space, making up and money. No score, and no verdict on whether you match.",
    },
    "/love": {
      title: "Relationship Advice: Crushes, Fights and Breakups",
      description: "Ten kinds of everyday love situations. For each one, separate what you saw from what you guess, then get one thing to say or do. No mind reading and no predictions.",
    },
    "/japan": {
      title: "Living in Japan: Loneliness, Work, Language, Love",
      description: "For people living, studying or working in Japan, and for couples from two cultures. Answers to twenty common worries and twelve situations, each with a Japanese phrase you can use.",
    },
    "/library": {
      title: "Library: Tarot Meanings, Zodiac, Love, Life in Japan",
      description: "A directory of everything you can read here without signing in: tarot card meanings, zodiac signs, numerology, love situations, life in Japan and self-reflection quizzes.",
    },
  },
  ko: {
    "": {
      title: "소울아틀리스 SoulAtlys | 매일 타로·별자리·심리 테스트",
      description: "하루 한 장 무료 타로, 12별자리, 나를 알아보는 심리 테스트. 마음을 적는 노트는 나만 볼 수 있어요. 운세는 재미와 돌아보기를 위한 것이고, 테스트는 진단이 아니에요.",
    },
    "/explore": {
      title: "타로·별자리 운세와 심리 테스트 모음",
      description: "타로, 별자리, 수비학, 점성술 주사위와 애착유형, 관계의 경계, 빅파이브 같은 심리 테스트를 한곳에 모았어요. 운세는 재미로 봐 주세요. 테스트는 진단이 아니에요.",
    },
    "/tarot/daily": {
      title: "무료 타로 카드 뽑기 | 오늘의 운세 타로 한 장",
      description: "연애, 인간관계, 일, 나 자신 중에서 주제를 고르고 78장 가운데 한 장을 뽑아요. 카드의 의미와 오늘 나에게 던질 질문을 읽어 보세요. 가입 없이 하루 한 장 무료예요.",
    },
    "/tarot/guide": {
      title: "타로 카드 의미 | 78장 해석과 키워드",
      description: "메이저 아르카나 22장과 마이너 아르카나 56장의 그림, 키워드, 연애·인간관계·일·나에 대한 의미를 정리했어요. 슈트별로 찾아보고 카드 외우기 연습도 할 수 있어요.",
    },
    "/zodiac": {
      title: "12별자리 성격과 이번 주 운세",
      description: "12별자리의 성격, 연애, 일, 잘 지내는 방법과 매주 바뀌는 운세를 모았어요. 내 별자리를 모르면 생일의 월과 일로 찾을 수 있어요. 가입도 횟수 제한도 없어요.",
    },
    "/match": {
      title: "별자리 궁합 | 연인·친구·동료·가족",
      description: "나와 상대의 별자리를 고르면 연인, 친구, 동료, 가족으로 어떻게 지내면 편한지, 무엇을 조심하면 좋은지 알려 드려요. 상대의 생일은 필요 없어요.",
    },
    "/chart": {
      title: "무료 네이탈 차트 | 상승궁·달 별자리·금성 별자리",
      description: "생년월일과 태어난 시간, 태어난 곳으로 상승궁, 달 별자리, 금성 별자리 등 열 개 천체의 위치와 하우스를 계산해요. 두 사람의 궁합 각도도 볼 수 있어요. 무료이고 가입도 필요 없으며, 출생 정보는 전송하지 않아요.",
    },
    "/numerology": {
      title: "수비학 계산기 | 생년월일로 보는 나의 숫자",
      description: "생일을 넣으면 한 자리가 될 때까지 더하는 과정과 1~9, 11, 22, 33의 의미를 볼 수 있어요. 계산은 사용하는 기기 안에서만 해요.",
    },
    "/lot": {
      title: "오늘의 운세 뽑기 | 온라인 오미쿠지와 연애운",
      description: "하루 한 번 뽑는 쪽지에서 소원, 인간관계, 일, 연애에 대한 한마디와 오늘 해 볼 작은 한 걸음을 읽어 보세요. 모든 글은 재미로 보는 창작이에요.",
    },
    "/astro-dice": {
      title: "점성술 주사위 해석 | 36면 기호와 의미",
      description: "행성, 별자리, 하우스 점성술 주사위 36면의 기호와 의미를 표로 정리했어요. 바로 온라인으로 굴려서 무엇을, 어떻게, 어느 부분에서 순서로 읽어 보세요. 무료이고 횟수 제한도 없어요.",
    },
    "/lenormand": {
      title: "레노먼드 카드 무료 뽑기 | 36장 의미 한눈에",
      description: "하루 한 번, 주제와 힌트 두 장을 무료로 뽑아요. 르노르망(레노먼드) 카드 36장의 그림, 연애와 일에서의 의미, 두 장을 잇는 방법, 타로와 다른 점도 정리했어요.",
    },
    "/wheel": {
      title: "점심 메뉴 룰렛 | 뭐 먹을지 돌려서 정하기",
      description: "점심 메뉴, 마실 것, 주말 계획, ‘할까 말까’를 바로 돌려 볼 수 있는 룰렛이에요. 선택지를 2~6개 직접 적어도 돼요. 확률은 모두 같고 로그인도 필요 없어요. 적은 내용은 전송하지 않아요.",
    },
    "/answer-book": {
      title: "질문을 떠올리고 한 페이지 펼치기 | 온라인 무료",
      description: "마음속으로 질문 하나를 떠올리고 페이지를 펼치면 오늘의 한마디가 나와요. 질문 입력도 가입도 필요 없어요. 하루 3번까지, 200개의 말은 모두 직접 쓴 글이에요.",
    },
    "/pair": {
      title: "두 사람 관계 테스트 | 연인·친구·가족 18문항",
      description: "각자 18문항에 답한 뒤 말하는 방식, 함께하는 시간, 혼자만의 시간, 화해, 돈에서 어디가 닮고 어디가 다른지 살펴봐요. 점수나 궁합 판정은 없어요.",
    },
    "/love": {
      title: "연애 고민 | 짝사랑·썸·다툼·이별·재회",
      description: "자주 겪는 연애 상황을 열 가지로 나눴어요. 본 것과 짐작한 것을 나눈 뒤, 해 볼 말이나 행동을 하나씩 알려 드려요. 상대의 마음을 맞히거나 결과를 예언하지 않아요.",
    },
    "/japan": {
      title: "일본 생활 고민 | 외로움·직장·일본어·국제 연애",
      description: "일본에서 살고, 공부하고, 일하는 사람과 국제 연애를 하는 사람을 위한 곳이에요. 자주 겪는 고민 20가지와 상황 12가지를 바로 쓸 수 있는 일본어 한마디와 함께 모았어요.",
    },
    "/library": {
      title: "라이브러리 | 카드 의미·별자리·연애·일본 생활",
      description: "로그인하지 않아도 볼 수 있는 내용의 목차예요. 타로와 카드 의미, 별자리, 수비학, 연애 상황별 도움말, 일본 생활 고민, 심리 테스트를 주제별로 찾아보세요.",
    },
  },
};
