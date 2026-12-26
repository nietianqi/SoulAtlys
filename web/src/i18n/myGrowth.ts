import type { Locale } from "./config";

/** 「我的成长」：心情、记录、画像、练习和回顾都从这一页进 */
type Copy = {
  title: string;
  /** 首页入口下面的一行 */
  hint: string;
  guest: string;
  records: string;
  journal: string;
  journalHint: string;
  readings: string;
  quizzes: string;
  /** 一套都没做过 */
  noQuiz: string;
  portraitHint: string;
  practice: string;
  /** 自助练习的名称，和 content/practice 里的一样；下面一行说有什么 */
  exercises: string;
  exercisesHint: string;
  /** 记下心情不好以后的一句 */
  low: string;
  recap: string;
};

export const myGrowth: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "我的成长",
    hint: "心情、记录、画像、练习和回顾",
    guest: "登录后，这些记录会一直留着，只有你自己看得到。",
    records: "我的记录",
    journal: "心事日记",
    journalHint: "写下的事，和还没回来看的下一步",
    readings: "占卜记录",
    quizzes: "测评记录",
    noQuiz: "还没有做过测评。",
    portraitHint: "把做过的测评汇在一起看",
    practice: "我的练习",
    exercises: "自助练习",
    exercisesHint: "心慌、睡不着、想太多时，跟着做几分钟",
    low: "难受的话，可以跟着做个几分钟的练习",
    recap: "成长回顾",
  },
  ja: {
    title: "わたしの歩み",
    hint: "気分・記録・まとめ・練習・ふり返り",
    guest: "ログインすると記録が残り、見られるのはあなただけです。",
    records: "記録",
    journal: "こころの日記",
    journalHint: "書いたことと、まだ見返していない次の一歩",
    readings: "占いの記録",
    quizzes: "チェックの記録",
    noQuiz: "まだチェックをしていません。",
    portraitHint: "これまでのチェックをまとめて見る",
    practice: "練習",
    exercises: "セルフケアの練習",
    exercisesHint: "不安、眠れない、考えすぎるときに。数分でできます",
    low: "つらいときは、数分の練習をやってみませんか",
    recap: "ふり返り",
  },
  en: {
    title: "My growth",
    hint: "Mood, records, self-portrait, practice and look-backs",
    guest: "Sign in to keep these records. Only you can see them.",
    records: "My records",
    journal: "Journal",
    journalHint: "What you wrote, and next steps you haven't come back to",
    readings: "Readings",
    quizzes: "Quizzes",
    noQuiz: "You haven't taken a quiz yet.",
    portraitHint: "See the quizzes you've taken in one place",
    practice: "My practice",
    exercises: "Self-help exercises",
    exercisesHint: "A few minutes for anxiety, sleep or a busy mind",
    low: "Rough day? Try a short exercise",
    recap: "Looking back",
  },
  ko: {
    title: "나의 성장",
    hint: "기분, 기록, 나의 모습, 연습과 돌아보기",
    guest: "로그인하면 기록이 계속 남고, 나만 볼 수 있어요.",
    records: "나의 기록",
    journal: "마음 일기",
    journalHint: "적어 둔 일과 아직 돌아보지 않은 다음 한 걸음",
    readings: "점 기록",
    quizzes: "테스트 기록",
    noQuiz: "아직 해 본 테스트가 없어요.",
    portraitHint: "지금까지 한 테스트를 한눈에 보기",
    practice: "나의 연습",
    exercises: "마음 돌보기 연습",
    exercisesHint: "불안하거나 잠이 안 올 때, 몇 분만 따라 해 보세요",
    low: "힘들다면 몇 분짜리 연습을 해 보세요",
    recap: "돌아보기",
  },
};
