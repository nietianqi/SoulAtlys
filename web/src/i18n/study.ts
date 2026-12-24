import type { Locale } from "./config";

/** 在日适应报告：结果页的单独同意，和运营后台的汇总。{n} 是显示平均值要满的人数 */
type Copy = {
  title: string;
  ask: string;
  detail: string;
  agree: string;
  on: string;
  policy: string;
  ops: { title: string; hint: string; people: string; few: string };
};

export const study: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "愿意把这次结果计入在日适应报告吗？",
    ask: "我们想用很多人的结果算出整体的平均值，写一份在日本生活的适应情况报告。不同意也没关系，其他功能照常能用。",
    detail: "只用于计算整体数字，不公开个人结果和逐题答案，也不公开昵称和邮箱。随时可以在这里或隐私中心取消，删除这次记录或注销账号后也不再计入。已经公开的报告没法单独去掉一个人的部分。",
    agree: "我同意把这次结果计入汇总",
    on: "已计入。取消勾选就会退出。",
    policy: "隐私政策",
    ops: {
      title: "在日适应报告的汇总",
      hint: "只计入本人单独同意的结果，每人每套只算最近一次。满 {n} 人才显示平均值，这个人数在发布报告前请统计专业人士确认。题目没有经过样本验证，参加的人也不是随机抽取，不能代表所有在日生活的人。",
      people: "{n} 人",
      few: "人数不够，暂不显示平均值",
    },
  },
  ja: {
    title: "この結果を「日本での暮らしレポート」の集計に加えてもよいですか？",
    ask: "多くの方の結果から全体の平均を出し、日本での暮らしへのなじみ方をまとめたレポートを作りたいと考えています。同意しなくても、ほかの機能はこれまでどおり使えます。",
    detail: "全体の数字を計算するためだけに使います。個人の結果や設問ごとの回答、表示名、メールアドレスは公開しません。ここやプライバシーセンターでいつでも取り消せます。この記録の削除や退会をしたあとも、集計に入りません。すでに公開したレポートから、お一人分だけを取り除くことはできません。",
    agree: "この結果を集計に加えることに同意します",
    on: "集計に加えました。チェックを外すと取り消せます。",
    policy: "プライバシーポリシー",
    ops: {
      title: "日本での暮らしレポートの集計",
      hint: "本人が個別に同意した結果だけを、1 人につき各チェックの最新 1 回分で数えます。平均は {n} 人以上で表示します。この人数は、公開の前に統計の専門家に確認してください。設問は標本による検証をしておらず、参加者も無作為に選んだものではないため、日本で暮らす人全体を表すものではありません。",
      people: "{n} 人",
      few: "人数が少ないため、平均はまだ表示しません",
    },
  },
  en: {
    title: "May we count this result in our Life in Japan report?",
    ask: "We'd like to work out overall averages from many people's results and write a report on how people settle into life in Japan. If you'd rather not, everything else works as before.",
    detail: "It is used only for overall numbers. We never publish individual results, answers, display names or email addresses. You can take this back at any time, here or in the privacy center, and deleting this record or closing your account also removes it from the totals. We can't take one person's part out of a report that is already published.",
    agree: "I agree to this result being counted in the totals",
    on: "Counted. Untick the box to take it back.",
    policy: "Privacy policy",
    ops: {
      title: "Totals for the Life in Japan report",
      hint: "Only results people separately agreed to share, one per person per questionnaire, the latest one. Averages appear from {n} people. Please have a statistician confirm that number before anything is published. The questions haven't been validated with a sample, and participants aren't a random sample, so the totals don't represent everyone living in Japan.",
      people: "{n} people",
      few: "Too few people to show averages yet",
    },
  },
  ko: {
    title: "이 결과를 ‘일본 생활 리포트’ 집계에 넣어도 될까요?",
    ask: "많은 분의 결과로 전체 평균을 내어 일본 생활에 적응하는 모습을 리포트로 정리하려고 해요. 동의하지 않아도 다른 기능은 그대로 쓸 수 있어요.",
    detail: "전체 숫자를 계산하는 데만 써요. 개인의 결과와 문항별 답변, 표시 이름, 이메일은 공개하지 않아요. 여기나 개인정보 센터에서 언제든 취소할 수 있고, 이 기록을 삭제하거나 탈퇴해도 집계에서 빠져요. 이미 공개한 리포트에서 한 사람 몫만 뺄 수는 없어요.",
    agree: "이 결과를 집계에 넣는 데 동의해요",
    on: "집계에 넣었어요. 체크를 풀면 취소돼요.",
    policy: "개인정보 처리방침",
    ops: {
      title: "일본 생활 리포트 집계",
      hint: "본인이 따로 동의한 결과만, 한 사람당 체크별로 가장 최근 한 번만 셉니다. 평균은 {n}명부터 표시합니다. 이 인원은 공개 전에 통계 전문가에게 확인받으세요. 문항은 표본으로 검증하지 않았고 참여자도 무작위로 뽑은 것이 아니어서, 일본에 사는 사람 전체를 대표하지 않습니다.",
      people: "{n}명",
      few: "인원이 적어 아직 평균을 표시하지 않습니다",
    },
  },
};
