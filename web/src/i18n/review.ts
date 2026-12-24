import type { ReviewState } from "@/lib/review";
import type { Locale } from "./config";

type Copy = {
  title: string;
  hint: string;
  preview: string;
  pairTitle: string;
  questions: string;
  states: Record<ReviewState, string>;
  live: string;
  closed: string;
  paused: string;
  changed: string;
  minor: string;
  minorHint: string;
  minorSave: string;
  sheet: string;
  pause: string;
  resume: string;
  pauseAsk: string;
  register: string;
  langs: string;
  name: string;
  qualification: string;
  date: string;
  conclusion: string;
  conclusions: Record<"APPROVED" | "CHANGES", string>;
  note: string;
  noteHint: string;
  consent: string;
  save: string;
  saved: string;
  /** 保存了，但没能让网页马上更新 */
  savedLate: string;
  history: string;
  none: string;
  scoringScale: string;
  scoringChoice: string;
  about: string;
  dims: string;
  items: string;
  reverse: string;
  results: string;
  tie: string;
  balanced: string;
  report: string;
  reportKeys: Record<"gain" | "cost" | "high" | "low" | "step", string>;
  sign: string[];
  print: string;
  source: string;
  levels: Record<string, string>;
  care: string;
};

/** 运营后台的测评复核，和给复核人看的全文页 */
export const reviewCopy: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "测评复核和发布",
    hint: "正式环境里，某种语言没有通过的复核，这种语言就不开放。通过之后又改了题目或结果文字的，也要先确认；改了计分的要重新复核。复核人不需要账号：把全文发给对方看，再在这里登记结果。",
    preview: "这个环境不要求复核，所以没有登记的也开放。",
    pairTitle: "双人关系测评",
    questions: "{n} 题",
    states: { NONE: "没有复核", CHANGES: "需要修改", APPROVED: "已通过", REWORDED: "文字改过，要确认", REVISED: "内容改过，要重新复核" },
    live: "开放中",
    closed: "没有开放",
    paused: "已临时下线",
    changed: "复核后文字改过",
    minor: "只改了错别字",
    minorHint: "意思没有变才能这样确认，并写明改了什么。意思变了，请找人重新复核。",
    minorSave: "确认并恢复开放",
    sheet: "看全文",
    pause: "临时下线",
    resume: "重新开放",
    pauseAsk: "下线后四种语言都不能做这套测评，做过的人仍然看得到自己的结果。确定下线吗？",
    register: "登记复核",
    langs: "看过的语言",
    name: "复核人姓名",
    qualification: "资质（会公开显示）",
    date: "复核日期",
    conclusion: "结论",
    conclusions: { APPROVED: "通过，可以开放", CHANGES: "需要修改" },
    note: "意见",
    noteHint: "只在这里显示。需要修改时必填。",
    consent: "复核人同意在测评页公开姓名、资质和日期",
    save: "保存记录",
    saved: "已保存，网页已更新。",
    savedLate: "已保存。网页没能马上更新，最迟 15 分钟后会变。",
    history: "复核记录",
    none: "还没有记录。",
    scoringScale: "每题 1–5 分，反向题倒过来计分。一项的平均分低于 2.5 算偏低，高于 3.5 算偏高，其余算居中。",
    scoringChoice: "每选一次对应的做法计 1 次，次数最多的是主要结果。",
    about: "介绍",
    dims: "看哪几个方面",
    items: "题目",
    reverse: "反向题",
    results: "结果文字",
    tie: "并列时",
    balanced: "都居中时",
    report: "深度报告",
    reportKeys: { gain: "照顾到什么", cost: "什么时候会卡住", high: "偏高", low: "偏低", step: "可以试的做法" },
    sign: ["复核人", "资质", "日期", "结论（通过 / 需要修改）", "意见"],
    print: "打印或存成 PDF",
    source: "题目来源和局限",
    levels: { LOW: "偏低", MID: "居中", HIGH: "偏高", SAME: "两人一样", DIFF: "不一样", MIX: "其他" },
    care: "感受到在意的方式",
  },
  ja: {
    title: "テストの監修と公開",
    hint: "本番環境では、監修が済んでいない言語は公開されません。承認後に設問や結果の文章を変えたときは確認が、採点を変えたときは再監修が必要です。監修者にアカウントは不要です。全文を見てもらい、結果をここに登録してください。",
    preview: "この環境では監修が必須ではないため、登録がなくても公開されています。",
    pairTitle: "ふたりの関係チェック",
    questions: "{n}問",
    states: { NONE: "未監修", CHANGES: "修正が必要", APPROVED: "承認済み", REWORDED: "文章が変わったため確認が必要", REVISED: "内容が変わったため再監修が必要" },
    live: "公開中",
    closed: "非公開",
    paused: "一時停止中",
    changed: "監修後に文章が変わりました",
    minor: "誤字だけを直した",
    minorHint: "意味が変わっていないときだけ、直した箇所を書いて確認してください。意味が変わったときは、もう一度監修を受けてください。",
    minorSave: "確認して公開を再開",
    sheet: "全文を見る",
    pause: "一時停止",
    resume: "公開を再開",
    pauseAsk: "停止すると、4つの言語すべてで受けられなくなります。受けた人は自分の結果を引き続き見られます。停止しますか？",
    register: "監修を登録",
    langs: "確認した言語",
    name: "監修者の名前",
    qualification: "資格（公開されます）",
    date: "監修日",
    conclusion: "結論",
    conclusions: { APPROVED: "承認、公開できる", CHANGES: "修正が必要" },
    note: "意見",
    noteHint: "ここだけに表示されます。修正が必要なときは必ず書いてください。",
    consent: "監修者は、名前・資格・日付をテストのページで公開することに同意しています",
    save: "記録を保存",
    saved: "保存しました。ページにも反映しました。",
    savedLate: "保存しました。ページにはすぐに反映できませんでした。遅くとも 15 分後に反映されます。",
    history: "監修の記録",
    none: "まだ記録がありません。",
    scoringScale: "1問1〜5点で、逆転項目は逆に数えます。平均が2.5より低ければ低め、3.5より高ければ高め、それ以外は中間です。",
    scoringChoice: "選んだやり方を1回ずつ数え、いちばん多いものが主な結果です。",
    about: "紹介文",
    dims: "見ている面",
    items: "設問",
    reverse: "逆転項目",
    results: "結果の文章",
    tie: "同点のとき",
    balanced: "どれも中間のとき",
    report: "詳しいレポート",
    reportKeys: { gain: "大事にできていること", cost: "つまずきやすいとき", high: "高め", low: "低め", step: "試せること" },
    sign: ["監修者", "資格", "日付", "結論（承認 / 修正が必要）", "意見"],
    print: "印刷・PDF保存",
    source: "設問の出典と限界",
    levels: { LOW: "低め", MID: "中間", HIGH: "高め", SAME: "二人とも同じ", DIFF: "違う", MIX: "その他" },
    care: "大切にされていると感じる方法",
  },
  en: {
    title: "Assessment review and publishing",
    hint: "In production, a language stays closed until someone has approved it. If questions or results are reworded later, confirm the change first. If scoring changes, it needs a new review. Reviewers don't need an account: send them the full text, then record the result here.",
    preview: "This environment doesn't require a review, so assessments without a record are open too.",
    pairTitle: "Two of Us",
    questions: "{n} questions",
    states: { NONE: "Not reviewed", CHANGES: "Needs changes", APPROVED: "Approved", REWORDED: "Text changed, needs a check", REVISED: "Changed, needs a new review" },
    live: "Open",
    closed: "Closed",
    paused: "Paused",
    changed: "Text changed since the review",
    minor: "Typos only",
    minorHint: "Confirm this only if the meaning is the same, and say what you fixed. If the meaning changed, ask for a new review.",
    minorSave: "Confirm and reopen",
    sheet: "Full text",
    pause: "Pause",
    resume: "Reopen",
    pauseAsk: "No one will be able to take it in any of the four languages. People who already did can still see their results. Pause it?",
    register: "Record a review",
    langs: "Languages reviewed",
    name: "Reviewer's name",
    qualification: "Qualification (shown publicly)",
    date: "Review date",
    conclusion: "Conclusion",
    conclusions: { APPROVED: "Approved, can be opened", CHANGES: "Needs changes" },
    note: "Comments",
    noteHint: "Shown only here. Required when changes are needed.",
    consent: "The reviewer agrees to show their name, qualification, and the date on the assessment page",
    save: "Save record",
    saved: "Saved. The public pages are up to date.",
    savedLate: "Saved. The public pages couldn't be updated right away. They will change within 15 minutes.",
    history: "Review history",
    none: "No records yet.",
    scoringScale: "Each question scores 1–5, and reversed items are scored the other way round. An average below 2.5 is low, above 3.5 is high, and anything else is in the middle.",
    scoringChoice: "Each answer counts once for the way it stands for. The one chosen most often is the main result.",
    about: "Introduction",
    dims: "What it looks at",
    items: "Questions",
    reverse: "Reversed",
    results: "Result texts",
    tie: "When tied",
    balanced: "When all are in the middle",
    report: "In-depth report",
    reportKeys: { gain: "What it takes care of", cost: "When it gets stuck", high: "High", low: "Low", step: "Something to try" },
    sign: ["Reviewer", "Qualification", "Date", "Conclusion (approved / needs changes)", "Comments"],
    print: "Print or save as PDF",
    source: "Source and limits",
    levels: { LOW: "Low", MID: "Middle", HIGH: "High", SAME: "Both the same", DIFF: "Different", MIX: "Other" },
    care: "What makes each feel cared for",
  },
  ko: {
    title: "테스트 감수와 공개",
    hint: "운영 환경에서는 감수를 통과하지 않은 언어는 공개되지 않아요. 통과한 뒤 문항이나 결과 글을 고치면 확인이, 채점을 바꾸면 새 감수가 필요해요. 감수자는 계정이 필요 없어요. 전체 글을 보여 드리고 결과를 여기에 등록하세요.",
    preview: "이 환경에서는 감수가 필수가 아니어서, 기록이 없어도 공개돼 있어요.",
    pairTitle: "두 사람 관계 테스트",
    questions: "{n}문항",
    states: { NONE: "감수 전", CHANGES: "수정 필요", APPROVED: "통과", REWORDED: "글이 바뀌어 확인 필요", REVISED: "내용이 바뀌어 다시 감수 필요" },
    live: "공개 중",
    closed: "비공개",
    paused: "잠시 내림",
    changed: "감수 후 글이 바뀜",
    minor: "오타만 고쳤어요",
    minorHint: "뜻이 그대로일 때만 고친 곳을 적고 확인하세요. 뜻이 바뀌었다면 다시 감수를 받으세요.",
    minorSave: "확인하고 다시 공개",
    sheet: "전체 글 보기",
    pause: "잠시 내리기",
    resume: "다시 공개",
    pauseAsk: "내리면 네 언어 모두에서 이 테스트를 할 수 없어요. 이미 한 사람은 자기 결과를 계속 볼 수 있어요. 내릴까요?",
    register: "감수 등록",
    langs: "확인한 언어",
    name: "감수자 이름",
    qualification: "자격 (공개돼요)",
    date: "감수 날짜",
    conclusion: "결론",
    conclusions: { APPROVED: "통과, 공개 가능", CHANGES: "수정 필요" },
    note: "의견",
    noteHint: "여기에만 표시돼요. 수정이 필요하면 꼭 적어 주세요.",
    consent: "감수자가 이름, 자격, 날짜를 테스트 페이지에 공개하는 데 동의했어요",
    save: "기록 저장",
    saved: "저장했어요. 페이지에도 반영했어요.",
    savedLate: "저장했어요. 페이지에는 바로 반영하지 못했어요. 늦어도 15분 안에 반영돼요.",
    history: "감수 기록",
    none: "아직 기록이 없어요.",
    scoringScale: "문항마다 1–5점이고, 역문항은 거꾸로 계산해요. 평균이 2.5보다 낮으면 낮은 편, 3.5보다 높으면 높은 편, 나머지는 가운데예요.",
    scoringChoice: "고른 방식을 한 번씩 세고, 가장 많은 것이 주된 결과예요.",
    about: "소개",
    dims: "살펴보는 면",
    items: "문항",
    reverse: "역문항",
    results: "결과 글",
    tie: "같을 때",
    balanced: "모두 가운데일 때",
    report: "심층 리포트",
    reportKeys: { gain: "챙기고 있는 것", cost: "막히기 쉬운 때", high: "높은 편", low: "낮은 편", step: "해 볼 만한 것" },
    sign: ["감수자", "자격", "날짜", "결론 (통과 / 수정 필요)", "의견"],
    print: "인쇄하거나 PDF로 저장",
    source: "문항 출처와 한계",
    levels: { LOW: "낮은 편", MID: "가운데", HIGH: "높은 편", SAME: "둘이 같음", DIFF: "다름", MIX: "그 밖" },
    care: "아낀다고 느끼는 방식",
  },
};
