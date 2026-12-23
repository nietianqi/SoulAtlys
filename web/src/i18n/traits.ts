import type { Locale } from "./config";

export type TraitGroup = "STRENGTH" | "RELATION" | "TALK" | "STRESS" | "WORK";

type Copy = {
  title: string; lead: string; groups: Record<TraitGroup, string>;
  from: string; chosen: string; score: string; full: string; mine: string; origin: string; words: string; wordsHint: string; save: string; reset: string;
  hide: string; hidden: string; show: string; goal: string; goalHint: string; goalPlace: string; goalAdd: string; goalEdit: string; crisis: string;
};

/** 画像里的特点：只说“这次作答里更常出现”，每条都能看依据、换说法、收起来 */
export const traitCopy: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "我的特点", lead: "来自你最近的作答，会随着重做而变化。点开看依据，不像你的可以改，也可以收起来。",
    groups: { STRENGTH: "优势", RELATION: "关系里的需要", TALK: "沟通习惯", STRESS: "压力从哪来", WORK: "工作偏好" },
    from: "来自「{title}」 · {date}", chosen: "{total} 题里有 {n} 题选了“{label}”。", score: "“{label}”平均 {score} 分（1–5 分）· {position}", full: "看完整结果",
    mine: "换成我的说法", origin: "原来的说法：{text}", words: "你会怎么说？", wordsHint: "最多 30 个字，只有你自己看得到。", save: "保存", reset: "用回原来的说法",
    hide: "不放在画像里", hidden: "收起来的 {n} 条", show: "放回来", goal: "近期想改善的一件事", goalHint: "写一件就好，想换随时换。只有你自己看得到。", goalPlace: "比如：有需要的时候早点说出来", goalAdd: "写一件", goalEdit: "改一下",
    crisis: "你写下的话让人担心。如果你现在有伤害自己的想法，请马上联系下面的求助资源。",
  },
  ja: {
    title: "わたしの特徴", lead: "最近の回答からわかったことです。受け直すと変わります。開くと理由が見られ、違うと感じたら書き換えたり、しまったりできます。",
    groups: { STRENGTH: "強み", RELATION: "関係の中で必要なこと", TALK: "伝え方のくせ", STRESS: "ストレスのもと", WORK: "仕事の好み" },
    from: "「{title}」より · {date}", chosen: "{total}問のうち{n}問で「{label}」を選びました。", score: "「{label}」の平均は{score}点（1〜5点）· {position}", full: "結果をすべて見る",
    mine: "自分の言葉にする", origin: "もとの表現：{text}", words: "あなたなら何と言いますか？", wordsHint: "30文字まで。あなただけが見られます。", save: "保存", reset: "もとの表現に戻す",
    hide: "まとめに入れない", hidden: "しまったもの {n}件", show: "戻す", goal: "最近、少し変えたいこと", goalHint: "1つだけで大丈夫。いつでも変えられます。あなただけが見られます。", goalPlace: "例：してほしいことを早めに伝える", goalAdd: "1つ書く", goalEdit: "書き直す",
    crisis: "書かれた内容が心配です。今、自分を傷つけたい気持ちがあるなら、すぐに下の相談先へ連絡してください。",
  },
  en: {
    title: "My traits", lead: "These come from your latest answers and change when you retake something. Open one to see why. If it doesn't sound like you, reword it or put it away.",
    groups: { STRENGTH: "Strengths", RELATION: "What I need from people", TALK: "How I communicate", STRESS: "Where stress comes from", WORK: "What I like at work" },
    from: "From “{title}” · {date}", chosen: "You chose “{label}” in {n} of {total} questions.", score: "“{label}” averages {score} (1–5) · {position}", full: "See the full result",
    mine: "Use my own words", origin: "Original: {text}", words: "How would you put it?", wordsHint: "Up to 30 characters. Only you can see it.", save: "Save", reset: "Back to the original",
    hide: "Keep out of my portrait", hidden: "Put away: {n}", show: "Bring back", goal: "One thing I'd like to improve", goalHint: "One is enough. Change it whenever you like. Only you can see it.", goalPlace: "For example: say what I need earlier", goalAdd: "Write one", goalEdit: "Edit",
    crisis: "What you wrote is worrying. If you are thinking about hurting yourself, please contact one of the resources below right now.",
  },
  ko: {
    title: "나의 특징", lead: "최근 답변에서 나온 내용이고, 다시 하면 달라져요. 열면 근거가 보이고, 나와 다르면 고치거나 넣어 둘 수 있어요.",
    groups: { STRENGTH: "강점", RELATION: "관계에서 필요한 것", TALK: "소통 습관", STRESS: "스트레스가 오는 곳", WORK: "일에서 좋아하는 것" },
    from: "‘{title}’에서 · {date}", chosen: "{total}문항 중 {n}문항에서 ‘{label}’ 쪽을 골랐어요.", score: "‘{label}’ 평균 {score}점(1–5점) · {position}", full: "전체 결과 보기",
    mine: "내 말로 바꾸기", origin: "원래 표현: {text}", words: "나라면 어떻게 말할까요?", wordsHint: "30자까지, 나만 볼 수 있어요.", save: "저장", reset: "원래 표현으로 되돌리기",
    hide: "모음에 넣지 않기", hidden: "넣어 둔 것 {n}개", show: "다시 꺼내기", goal: "요즘 조금 바꾸고 싶은 일", goalHint: "하나면 충분하고 언제든 바꿀 수 있어요. 나만 볼 수 있어요.", goalPlace: "예: 필요한 걸 조금 일찍 말하기", goalAdd: "하나 적기", goalEdit: "고치기",
    crisis: "적어 준 말이 걱정돼요. 지금 스스로를 해치고 싶은 마음이 든다면 바로 아래 도움받을 곳에 연락하세요.",
  },
};
