import type { PracticePath } from "../lib/practice";
import type { Locale } from "./config";

/** 练习做完以后问一句感觉。不评价做得好不好，也不说练习一定有用 */
type Copy = {
  ask: string;
  recordNotice: string;
  /** 依次对应 BETTER、SAME、WORSE */
  options: readonly [string, string, string];
  replies: readonly [string, string, string];
  /** 感觉差不多时，去练习目录 */
  others: string;
  /** 更难受时，去看可以找谁说 */
  talk: string;
  /** 登录用户：记下来以后的一行 */
  /** 记下以后；觉得好一点的次数大于 0 才接着说次数，不对刚说更难受的人念“0 次” */
  saved: string;
  savedTimes: string;
  /** 没登录 */
  guest: string;
  /** 回顾和成长页里的每一行：练习的名字（和 content/practice 里的一样），做过几次 */
  names: Record<PracticePath, string>;
  tally: string;
  tallyBetter: string;
};

export const afterPractice: Record<Locale, Copy> = {
  "zh-Hans": {
    ask: "和开始前比，现在感觉怎么样？",
    recordNotice: "可跳过。点选后只记录练习名称和感受，不会保存填写的文字。",
    options: ["好一点", "差不多", "更难受"],
    replies: [
      "那就好。下次难受时，可以直接从这里开始。",
      "没有马上变好也很正常。可以再做一遍，也可以换一个试试。",
      "那就先停下来，不用勉强做完。更难受不代表你做错了。看看周围，喝口水，动一动手脚。如果一直停不下来，找个人说说。",
    ],
    others: "看看别的练习",
    talk: "可以找谁说",
    saved: "记下了，只有你能看到。",
    savedTimes: "这个练习你记过 {n} 次，其中 {m} 次觉得好一点。",
    guest: "登录后可以把每次的感觉记下来，慢慢看出哪个练习更适合你。",
    names: { "/practice/breathing": "呼吸练习", "/practice/grounding": "54321 着陆练习", "/practice/muscle-relaxation": "肌肉放松", "/practice/cognitive-shuffle": "认知洗牌", "/practice/worry-time": "担忧时间", "/practice/thought-record": "想法记录" },
    tally: "{n} 次",
    tallyBetter: "{n} 次，其中 {m} 次觉得好一点",
  },
  ja: {
    ask: "始める前とくらべて、いまの気分はどうですか？",
    recordNotice: "回答は任意です。選ぶと練習名と気分を記録します。入力した文章は一緒に保存しません。",
    options: ["少し楽", "変わらない", "つらい"],
    replies: [
      "よかったです。次につらくなったときも、ここから始められます。",
      "すぐに変わらなくても、おかしなことではありません。もう一度やっても、別の練習を試しても大丈夫です。",
      "ここで止めましょう。最後までやらなくて大丈夫です。つらくなったのは、やり方が悪かったからではありません。まわりを見て、水を飲んで、手足を少し動かしてみてください。つらさが続くときは、だれかに話してください。",
    ],
    others: "ほかの練習を見る",
    talk: "話せる相手を探す",
    saved: "記録しました。見られるのはあなただけです。",
    savedTimes: "この練習の記録は {n} 回、そのうち {m} 回は「少し楽」でした。",
    guest: "ログインすると、毎回の気分を記録できます。自分に合う練習が少しずつ見えてきます。",
    names: { "/practice/breathing": "呼吸法", "/practice/grounding": "54321グラウンディング", "/practice/muscle-relaxation": "筋弛緩法", "/practice/cognitive-shuffle": "認知シャッフル", "/practice/worry-time": "心配ごとの時間", "/practice/thought-record": "コラム法" },
    tally: "{n} 回",
    tallyBetter: "{n} 回（うち {m} 回は「少し楽」）",
  },
  en: {
    ask: "How do you feel compared with before you started?",
    recordNotice: "Optional. Choosing a feeling logs the exercise and your response, without your written notes.",
    options: ["A bit better", "About the same", "Worse"],
    replies: [
      "Good. Next time things get hard, you can start right here.",
      "It's normal not to feel a change right away. You can go through it again or try a different one.",
      "Then stop here. You don't have to finish. Feeling worse doesn't mean you did it wrong. Look around the room, drink some water, move your hands and feet. If it doesn't let up, talk to someone.",
    ],
    others: "See other exercises",
    talk: "Find someone to talk to",
    saved: "Saved. Only you can see it.",
    savedTimes: "Times recorded for this exercise: {n}. Times you felt a bit better: {m}.",
    guest: "Sign in to keep track of how you feel each time and see which exercises suit you.",
    names: { "/practice/breathing": "Breathing exercises", "/practice/grounding": "5-4-3-2-1 grounding", "/practice/muscle-relaxation": "Muscle relaxation", "/practice/cognitive-shuffle": "Cognitive shuffle", "/practice/worry-time": "Worry time", "/practice/thought-record": "Thought record" },
    tally: "Recorded: {n}",
    tallyBetter: "Recorded: {n} · felt better: {m}",
  },
  ko: {
    ask: "시작하기 전과 비교하면 지금 기분은 어떤가요?",
    recordNotice: "건너뛰어도 돼요. 선택하면 연습 이름과 기분만 기록하고 작성한 글은 함께 저장하지 않아요.",
    options: ["조금 나아요", "비슷해요", "더 힘들어요"],
    replies: [
      "다행이에요. 다음에 힘들 때도 여기서 바로 시작하면 돼요.",
      "바로 달라지지 않는 건 자연스러운 일이에요. 한 번 더 하거나 다른 연습을 해 봐도 좋아요.",
      "그럼 여기서 멈춰요. 끝까지 하지 않아도 괜찮아요. 더 힘들어졌다고 해서 잘못한 게 아니에요. 주위를 둘러보고, 물을 마시고, 손발을 조금 움직여 보세요. 계속 힘들면 누군가에게 이야기해 주세요.",
    ],
    others: "다른 연습 보기",
    talk: "이야기할 곳 찾기",
    saved: "기록했어요. 나만 볼 수 있어요.",
    savedTimes: "이 연습을 {n}번 기록했고, 그중 {m}번은 조금 나아졌어요.",
    guest: "로그인하면 할 때마다의 기분을 기록해 두고, 어떤 연습이 나에게 맞는지 볼 수 있어요.",
    names: { "/practice/breathing": "호흡법", "/practice/grounding": "54321 그라운딩", "/practice/muscle-relaxation": "근육이완법", "/practice/cognitive-shuffle": "인지 셔플", "/practice/worry-time": "걱정 시간", "/practice/thought-record": "사고기록지" },
    tally: "{n}번",
    tallyBetter: "{n}번, 그중 {m}번은 조금 나아졌어요",
  },
};
