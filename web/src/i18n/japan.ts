import type { Locale } from "./config";

type Copy = { title: string; lead: string; quizzes: string; pair: string; scenes: string; look: string; act: string; say: string; talk: string; community: string; note: string; };

/** 在日生活与跨文化专题 */
export const japanCopy: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "在日生活与跨文化",
    lead: "给在日本生活、留学、工作的人，也给和不同文化的人一起生活的人。先看看自己卡在哪里，再拿一句今天就能用的日语。",
    quizzes: "看看自己",
    pair: "关系里有两种文化",
    scenes: "这些时候可以怎么办",
    look: "可以这样看",
    act: "可以这样做",
    say: "可以这样说",
    talk: "想找人说说",
    community: "问问同样在日本的人",
    note: "这里不提供签证、法律和医疗意见。手续上的问题，请以官方窗口的说明为准。",
  },
  ja: {
    title: "日本での暮らしと異文化",
    lead: "日本で暮らす、学ぶ、働く人と、違う文化の人と暮らす人へ。どこで困っているかを見て、今日から使える一言を持ち帰りましょう。",
    quizzes: "自分を見てみる",
    pair: "二つの文化がある関係",
    scenes: "こんなときは",
    look: "こう見てみる",
    act: "こうしてみる",
    say: "こう言ってみる",
    talk: "誰かに話したい",
    community: "日本で暮らす人に聞く",
    note: "在留資格、法律、医療についての助言はしていません。手続きは公的な窓口の案内を確認してください。",
  },
  en: {
    title: "Life in Japan and across cultures",
    lead: "For people living, studying, or working in Japan, and for anyone sharing life with someone from another culture. See where you get stuck, then take home a Japanese phrase you can use today.",
    quizzes: "Look at yourself",
    pair: "Two cultures in one relationship",
    scenes: "What to do when…",
    look: "One way to see it",
    act: "Something to try",
    say: "Something to say",
    talk: "Talk to someone",
    community: "Ask others living in Japan",
    note: "We don't give visa, legal, or medical advice. For paperwork, please follow the official offices.",
  },
  ko: {
    title: "일본 생활과 다른 문화",
    lead: "일본에서 살고, 배우고, 일하는 사람과 다른 문화의 사람과 함께 사는 사람을 위한 곳이에요. 어디서 막히는지 보고, 오늘 바로 쓸 수 있는 일본어 한마디를 가져가세요.",
    quizzes: "나를 살펴보기",
    pair: "두 문화가 있는 관계",
    scenes: "이럴 때는",
    look: "이렇게 볼 수 있어요",
    act: "이렇게 해 보세요",
    say: "이렇게 말해 보세요",
    talk: "누군가에게 말하고 싶을 때",
    community: "일본에 사는 사람에게 묻기",
    note: "비자, 법률, 의료 조언은 하지 않아요. 절차는 공식 창구의 안내를 확인하세요.",
  },
};
