import type { Locale } from "./config";

/** 结果页的分享。发出去的只有这里拼出来的一句话和说明页链接 */
type Copy = {
  title: string;
  pick: string;
  only: string;
  preview: string;
  promise: string;
  /** 情境测评：做法；维度测评：维度和档位 */
  choice: string;
  scale: string;
  plain: string;
  share: string;
  copy: string;
  copied: string;
};

export const quizShare: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "分享给朋友",
    pick: "想分享哪一项？",
    only: "只分享测评，不写结果",
    preview: "对方会收到",
    promise: "分数、每题的答案和昵称都不会发出去。链接打开后只有这种结果的一般说明，看不到你的记录。",
    choice: "我做了「{quiz}」，这次最常选的是「{name}」。",
    scale: "我做了「{quiz}」，这次的「{trait}」是「{name}」。",
    plain: "我做了「{quiz}」，你也可以试试。",
    share: "分享",
    copy: "复制文字和链接",
    copied: "已复制",
  },
  ja: {
    title: "友だちにシェアする",
    pick: "どれをシェアしますか？",
    only: "結果は書かず、チェックだけ紹介する",
    preview: "相手に届く内容",
    promise: "点数、設問ごとの回答、表示名は送られません。リンク先にあるのはこの結果の一般的な説明だけで、あなたの記録は見えません。",
    choice: "「{quiz}」をやってみたら、今回いちばん多かったのは「{name}」でした。",
    scale: "「{quiz}」をやってみたら、今回の「{trait}」は「{name}」でした。",
    plain: "「{quiz}」をやってみました。よかったら試してみてください。",
    share: "シェアする",
    copy: "コピーする",
    copied: "コピーしました",
  },
  en: {
    title: "Share with a friend",
    pick: "Which one would you like to share?",
    only: "Just the questionnaire, not my result",
    preview: "What they will receive",
    promise: "Your scores, answers and display name are never sent. The link opens a general explanation of this result. Your record can't be seen there.",
    choice: "I tried “{quiz}”. This time I chose “{name}” most often.",
    scale: "I tried “{quiz}”. This time my “{trait}” came out as “{name}”.",
    plain: "I tried “{quiz}”. You might like it too.",
    share: "Share",
    copy: "Copy text and link",
    copied: "Copied",
  },
  ko: {
    title: "친구에게 공유하기",
    pick: "어떤 결과를 공유할까요?",
    only: "결과는 빼고 테스트만 소개하기",
    preview: "상대가 받는 내용",
    promise: "점수, 문항별 답변, 표시 이름은 보내지 않아요. 링크를 열면 이 결과에 대한 일반적인 설명만 나오고, 내 기록은 보이지 않아요.",
    choice: "‘{quiz}’를 해 봤어요. 이번에 가장 많이 고른 건 ‘{name}’ 쪽이에요.",
    scale: "‘{quiz}’를 해 봤어요. 이번 ‘{trait}’ 결과는 ‘{name}’ 쪽이에요.",
    plain: "‘{quiz}’를 해 봤어요. 관심 있으면 해 보세요.",
    share: "공유하기",
    copy: "글과 링크 복사",
    copied: "복사했어요",
  },
};
