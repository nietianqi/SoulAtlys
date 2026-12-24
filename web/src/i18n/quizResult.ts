import type { Locale } from "./config";

/** 结果页：默认只展开结论、各项分析、一个行动和深度报告，其余收在「更多」里 */
type Copy = {
  /** 右上角的分享按钮 */
  share: string;
  close: string;
  step: string;
  /** 没选作行动的其他做法 */
  others: string;
  more: string;
  /** 深度报告按钮下面，后面跟「付费或看广告」 */
  locked: string;
};

export const quizResult: Record<Locale, Copy> = {
  "zh-Hans": {
    share: "分享结果",
    close: "关闭",
    step: "这次可以先试一件事",
    others: "换一个做法",
    more: "记录与更多",
    locked: "需要付费或看一段广告。上面的结果已经完整，不看也不影响。",
  },
  ja: {
    share: "結果をシェア",
    close: "閉じる",
    step: "まずひとつ試すなら",
    others: "別のやり方にする",
    more: "記録・その他",
    locked: "お支払いか広告の視聴が必要です。上の結果だけで完結しているので、見なくても問題ありません。",
  },
  en: {
    share: "Share this result",
    close: "Close",
    step: "One thing to try first",
    others: "Pick a different one",
    more: "Records and more",
    locked: "You'll need to pay or watch an ad. The result above is already complete without it.",
  },
  ko: {
    share: "결과 공유",
    close: "닫기",
    step: "먼저 해볼 한 가지",
    others: "다른 방법으로 바꾸기",
    more: "기록과 더 보기",
    locked: "결제하거나 광고를 보면 열려요. 위의 결과만으로도 충분하니 보지 않아도 괜찮아요.",
  },
};
