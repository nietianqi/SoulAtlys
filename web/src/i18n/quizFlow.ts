export const quizFlow = {
  "zh-Hans": {
    when: ["今天","本周","下次遇到时"],
    guide: ["按需要选择，快速自评看一件事，情境测评看惯常做法，多维自评看近期习惯。","从日常场景中选出常用做法，核对后查看次数和建议。","用两道题回想一件小事，看看是否适合继续尝试。","回顾过去两周，从三个方面观察自己的做法。"],
    how: "怎样作答", scenario: "想起最近一次相似经历，选最接近实际反应的一项。没有标准答案。", draft: "提交前，草稿只留在这个标签页。切换账号或放弃时清除。",
    steps: ["作答","核对","解读"], done: "已答 {n} / {total}", resume: "继续作答", pause: "暂停并保留进度", discard: "放弃本次作答", confirm: "确定清除本次选择吗？", flag: "稍后再看", marked: "已标记",
    review: "核对答案", hint: "点任意一题可修改。确认后再查看结果。", edit: "修改", submit: "确认并查看结果", changed: "题目已更新或记录已变更。请确认后重新开始。", restart: "重新开始", failed: "无法暂存，请检查浏览器存储设置。",
    explain: "每题只记一次。次数表示你在这些场景中选择这种做法的频率，无法用来判断能力高低。", suggestion: "根据这次选择，试试下面的做法。你可以改成自己的话。", axes: "按最近两周的实际情况作答。没遇到的情境选「不适用」，不计入该维度的题数。", close: "关闭后本次作答会清空，确定退出吗？", skip: "不适用 {n} 题", end: "完成并返回测评",
  },
  en: {
    when: ["Today","This week","Next time"],
    guide: ["Try one habit, explore everyday choices, or review three areas of your life.","Choose your usual responses, check your answers and explore your patterns.","Two questions to see whether one habit works for you.","Review three areas of your life over the past two weeks."],
    how: "How to answer", scenario: "Recall a similar moment. Choose what you actually did. There are no right answers.", draft: "Before submission, your draft stays in this tab. Switching accounts or discarding clears it.",
    steps: ["Answer","Review","Result"], done: "{n} of {total} answered", resume: "Resume", pause: "Pause and keep progress", discard: "Discard draft", confirm: "Clear these answers?", flag: "Review later", marked: "Flagged",
    review: "Review answers", hint: "Tap an answer to edit it before you confirm.", edit: "Edit", submit: "Confirm and see results", changed: "The questions or record changed. Please confirm to start again.", restart: "Start over", failed: "Cannot save progress. Check your browser storage settings.",
    explain: "Each question counts once. The totals describe how often you chose each approach in these situations. They do not measure ability.", suggestion: "Try this suggestion based on your choices, or put it in your own words.", axes: "Think of the last two weeks. Choose “Not applicable” for situations you didn’t encounter. Those items are excluded from the totals.", close: "Closing clears your answers. Leave now?", skip: "{n} not applicable", end: "Finish and return to assessments",
  },
  ja: {
    when: ["今日","今週","次の機会"],
    guide: ["一つの習慣、日常の場面、最近の傾向から選べます。","普段の行動を選び、回答を確認してから傾向とヒントを見ます。","二つの質問で、一つの習慣が自分に合うか振り返ります。","過去2週間の行動を三つの視点から振り返ります。"],
    how: "回答のしかた", scenario: "最近の似た場面を思い出し、実際の行動に一番近いものを選びます。正解はありません。", draft: "送信前の回答はこのタブにだけ残ります。アカウントの変更や破棄で消えます。",
    steps: ["回答","確認","結果"], done: "{total}問中{n}問回答", resume: "続きから回答", pause: "回答を残して中断", discard: "回答を破棄", confirm: "今回の回答を消しますか？", flag: "後で見直す", marked: "見直し予定",
    review: "回答を確認", hint: "各項目を押すと回答を変更できます。確認後に結果を表示します。", edit: "変更", submit: "確認して結果を見る", changed: "設問または記録が変わりました。確認して最初から始めてください。", restart: "最初から", failed: "一時保存できません。ブラウザの保存設定をご確認ください。",
    explain: "1問ごとに選んだ行動を1回と数えます。この場面での選択の傾向を示すもので、能力の評価には使えません。", suggestion: "今回の回答に合わせた提案です。自分の言葉に変えてみましょう。", axes: "過去2週間を振り返ります。経験しなかった場面は「該当なし」を選ぶと集計から除外されます。", close: "閉じると今回の回答が消えます。終了しますか？", skip: "該当なし {n}問", end: "終了して一覧に戻る",
  },
  ko: {
    when: ["오늘","이번 주","다음 기회"],
    guide: ["한 가지 습관, 일상 속 선택, 최근의 경향 중에서 골라 보세요.","평소 행동을 고르고 답변을 확인한 뒤 횟수와 제안을 살펴보세요.","두 질문으로 한 가지 습관이 나에게 맞는지 알아보세요.","지난 2주간의 행동을 세 가지 관점에서 돌아보세요."],
    how: "답변 방법", scenario: "최근 비슷한 상황에서 실제로 어떻게 했는지 떠올려 보세요. 정답은 없어요.", draft: "제출 전에는 이 탭에만 임시 저장돼요. 계정을 바꾸거나 답변을 버리면 지워져요.",
    steps: ["답변","확인","결과"], done: "{total}개 중 {n}개 완료", resume: "이어서 답변", pause: "진행 상황을 남기고 중단", discard: "답변 버리기", confirm: "이번 답변을 지울까요?", flag: "나중에 검토", marked: "검토 표시",
    review: "답변 확인", hint: "항목을 누르면 수정할 수 있어요. 확인 후 결과를 보세요.", edit: "수정", submit: "확인하고 결과 보기", changed: "질문이나 기록이 변경됐어요. 확인 후 다시 시작해 주세요.", restart: "다시 시작", failed: "임시 저장이 안 돼요. 브라우저 저장 설정을 확인해 주세요.",
    explain: "한 문항은 한 번만 집계해요. 각 상황에서 선택한 행동의 빈도만 보여 주며 능력을 평가하지 않아요.", suggestion: "답변에 따른 제안이에요. 내 말로 바꿔 보세요.", axes: "지난 2주를 떠올려 보세요. 겪지 않은 상황은 ‘해당 없음’을 고르면 집계에서 제외돼요.", close: "닫으면 이번 답변이 지워져요. 나갈까요?", skip: "해당 없음 {n}개", end: "마치고 목록으로",
  },
};
