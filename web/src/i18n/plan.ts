import type { PlanKind } from "@/lib/plan";
import type { Locale } from "./config";

type Copy = {
  title: string; mine: string; lead: string; empty: string; emptyGo: string; guest: string;
  day: string; kinds: Record<PlanKind, { title: string; body: string }>;
  claim: string; claimHint: string; go: string; today: string; todayGo: string;
  feel: string; feelings: { EASIER: string; SAME: string; HARDER: string }; note: string; noteHint: string;
  done: string; skip: string; save: string; edit: string; rest: string; next: string; later: string; pace: string;
  state: { DONE: string; SKIPPED: string }; active: string; finished: string; progress: string;
  remind: string; remindHint: string; off: string; hour: string; mail: string;
  end: string; count: string; easier: string; harder: string; none: string; keep: string; write: string;
  retest: string; retestHint: string; retestIn: string; retestOn: string; cancel: string; again: string; fresh: string;
  remove: string; removeConfirm: string; crisis: string; privacy: string;
};

/** 七天计划。漏了几天也不提醒“断了”，只说接下来做哪一天 */
export const planCopy: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "七天计划", mine: "我的七天计划", lead: "每天一件小事，按自己的步子来。停几天也没关系，回来接着做就好。",
    empty: "还没有计划。打开一份深度报告，就能领取按你的回答排好的七天。", emptyGo: "去看看测评", guest: "登录后才能看到自己的计划。",
    day: "第 {n} 天",
    kinds: {
      OBSERVE: { title: "认识这种做法", body: "先不改变什么。今天留意一次和「{label}」有关的时刻，记下当时发生了什么。" },
      RECORD: { title: "记一次真实的情境", body: "今天遇到和「{label}」有关的事时，记下是谁、什么事、你怎么做的。当时也可以试试：" },
      DO: { title: "试一种新的说法或做法", body: "找一个小场合试一次，不用做得完美。" },
      FEEL: { title: "看看心情", body: "留意一次和「{label}」有关的时刻，前后的心情有什么变化。可以参考：" },
      REPEAT: { title: "再做一次最顺手的", body: "从前几天里挑一件最顺手的，再做一次。" },
      REVIEW: { title: "回头看这一周", body: "哪一件有用，哪一件不适合你？留下一件想继续的就够了。" },
    },
    claim: "领取这份计划", claimHint: "领取后一直能用，不受报告能看多久的影响。", go: "继续七天计划", today: "今天的一小步", todayGo: "去做",
    feel: "做完感觉怎么样？（可以不选）", feelings: { EASIER: "轻松一点", SAME: "差不多", HARDER: "有点难" },
    note: "想记一句的话（可以不写）", noteHint: "只有你自己能看到。",
    done: "今天做了", skip: "跳过这一天", save: "保存", edit: "改一下", rest: "今天这一步完成了。下一步从 {date} 开始。", next: "接下来", later: "后面几天", pace: "一天只做一步，跳过不算少做。",
    state: { DONE: "做了", SKIPPED: "跳过" }, active: "进行中", finished: "做完的", progress: "做了 {done} 天，跳过 {skipped} 天",
    remind: "要不要提醒？", remindHint: "东京时间。连续提醒三次没有回来，就不再打扰。提醒里不写计划的内容。", off: "不提醒", hour: "{n}:00", mail: "也发邮件",
    end: "七天走完了", count: "这七天你做了 {done} 天，跳过 {skipped} 天。", easier: "觉得轻松的", harder: "有点难的", none: "这次没有记下感受。回想一下，哪一天最容易开始？",
    keep: "挑一件轻松的，下周继续做一次就好。难的可以先放着，它不一定适合你。", write: "写进心事本",
    retest: "过一阵再测一次？", retestHint: "太快再测，看到的多半是当天的心情。隔两周以上再比较，更看得出变化。", retestIn: "{n} 天后提醒我", retestOn: "约好 {date} 提醒你再测一次。", cancel: "不用提醒了",
    again: "现在再测一次", fresh: "再领一份新计划要先打开报告",
    remove: "删除这份计划", removeConfirm: "删除后找不回来，写下的话也会一起删除。要删除吗？",
    crisis: "你写下的话让人担心。如果你现在有伤害自己的想法，请马上联系下面的求助资源。", privacy: "计划和写下的话只有你能看到，可以在隐私中心导出或清空。",
  },
  ja: {
    title: "7日間のプラン", mine: "わたしの7日間プラン", lead: "1日に小さなことを1つ。自分のペースで大丈夫です。何日か空いても、戻ったところから続けられます。",
    empty: "まだプランがありません。詳しいレポートを開くと、回答に合わせた7日間を受け取れます。", emptyGo: "診断を見る", guest: "ログインすると、自分のプランを見られます。",
    day: "{n}日目",
    kinds: {
      OBSERVE: { title: "いつものやり方を知る", body: "まだ何も変えません。今日「{label}」に関わる場面に1つ気づき、何が起きたかを書き留めます。" },
      RECORD: { title: "実際の場面を1つ記録する", body: "今日「{label}」に関わることがあったら、誰と、何があり、どうしたかを書きます。そのとき、こんなことも試せます。" },
      DO: { title: "新しい言い方ややり方を試す", body: "小さな場面で1回だけ。うまくできなくても大丈夫です。" },
      FEEL: { title: "気持ちを見てみる", body: "「{label}」に関わる場面の前とあとで、気持ちがどう変わったかに気づきます。ヒントはこちら。" },
      REPEAT: { title: "やりやすかったことをもう一度", body: "ここまでで、いちばんやりやすかったものをもう一度。" },
      REVIEW: { title: "この1週間をふりかえる", body: "役に立ったのは？ 合わなかったのは？ 続けたいものを1つ残せば十分です。" },
    },
    claim: "このプランを受け取る", claimHint: "受け取ったあとは、レポートの期限に関係なくずっと使えます。", go: "7日間プランを続ける", today: "今日の小さな一歩", todayGo: "やってみる",
    feel: "やってみてどうでしたか？（選ばなくても大丈夫）", feelings: { EASIER: "少し楽になった", SAME: "変わらない", HARDER: "少し難しかった" },
    note: "書いておきたいこと（なくても大丈夫）", noteHint: "あなただけが見られます。",
    done: "今日やった", skip: "この日はとばす", save: "保存", edit: "書き直す", rest: "今日の一歩は終わりました。次は{date}からです。", next: "次の一歩", later: "このあとの日", pace: "1日に1つだけ。とばしても大丈夫です。",
    state: { DONE: "やった", SKIPPED: "とばした" }, active: "進行中", finished: "終わったプラン", progress: "{done}日やった・{skipped}日とばした",
    remind: "お知らせしますか？", remindHint: "東京時間です。3回続けて戻らなければ、お知らせを止めます。プランの内容は書きません。", off: "お知らせなし", hour: "{n}:00", mail: "メールでも受け取る",
    end: "7日間が終わりました", count: "7日のうち{done}日やって、{skipped}日とばしました。", easier: "楽になったこと", harder: "少し難しかったこと", none: "今回は感じたことの記録がありません。どの日がいちばん始めやすかったですか？",
    keep: "楽だったものを1つ選んで、来週もう一度だけ。難しかったものは置いておいて大丈夫。合わないだけかもしれません。", write: "ノートに書く",
    retest: "少したってからもう一度？", retestHint: "すぐに受け直すと、その日の気分が出やすくなります。2週間以上あけると、変化がわかりやすくなります。", retestIn: "{n}日後に知らせる", retestOn: "{date}に、もう一度受けるお知らせをします。", cancel: "お知らせをやめる",
    again: "今もう一度受ける", fresh: "新しいプランはレポートから受け取れます",
    remove: "このプランを削除", removeConfirm: "削除すると元に戻せません。書いた内容も一緒に消えます。削除しますか？",
    crisis: "書かれた内容が心配です。今、自分を傷つけたい気持ちがあるなら、すぐに下の相談先へ連絡してください。", privacy: "プランと書いた内容はあなただけが見られます。プライバシーセンターで書き出しや削除ができます。",
  },
  en: {
    title: "Seven-day plan", mine: "My seven-day plans", lead: "One small thing a day, at your own pace. If you stop for a few days, just pick it up again.",
    empty: "No plans yet. Open an in-depth report to get seven days based on your answers.", emptyGo: "Browse assessments", guest: "Sign in to see your plans.",
    day: "Day {n}",
    kinds: {
      OBSERVE: { title: "Get to know the habit", body: "Don't change anything yet. Notice one moment today that relates to “{label}” and write down what happened." },
      RECORD: { title: "Record one real moment", body: "When something related to “{label}” comes up today, write down who, what, and what you did. You could also try this:" },
      DO: { title: "Try a new way", body: "Try it once in a small situation. It doesn't have to be perfect." },
      FEEL: { title: "Check how you feel", body: "Notice a moment related to “{label}”. How did your mood change before and after? Something to go by:" },
      REPEAT: { title: "Repeat the easiest one", body: "Pick whichever of the last few days felt easiest and do it once more." },
      REVIEW: { title: "Look back at the week", body: "What helped, and what didn't suit you? Keeping one thing is enough." },
    },
    claim: "Take this plan", claimHint: "It stays yours, however long the report is open.", go: "Continue the seven-day plan", today: "Today's small step", todayGo: "Open",
    feel: "How did it feel? (optional)", feelings: { EASIER: "A bit easier", SAME: "About the same", HARDER: "A bit hard" },
    note: "Anything to note? (optional)", noteHint: "Only you can see this.",
    done: "Done today", skip: "Skip this day", save: "Save", edit: "Edit", rest: "Today's step is done. The next one opens on {date}.", next: "Up next", later: "The days after", pace: "One step a day. Skipping is fine.",
    state: { DONE: "Done", SKIPPED: "Skipped" }, active: "In progress", finished: "Finished", progress: "{done} done, {skipped} skipped",
    remind: "Want a reminder?", remindHint: "Tokyo time. After three reminders without a visit, we stop. Reminders never mention what is in your plan.", off: "No reminder", hour: "{n}:00", mail: "Email me too",
    end: "Your seven days are complete", count: "You did {done} of the seven days and skipped {skipped}.", easier: "What felt easier", harder: "What felt hard", none: "You didn't note any feelings this time. Which day was easiest to start?",
    keep: "Pick one that felt easy and do it once next week. Leave the hard ones for now. They may simply not suit you.", write: "Write it in my journal",
    retest: "Take it again later?", retestHint: "If you retake it too soon, you mostly see that day's mood. After two weeks or more, changes are easier to see.", retestIn: "Remind me in {n} days", retestOn: "We'll remind you to retake it on {date}.", cancel: "Cancel the reminder",
    again: "Take it again now", fresh: "Open a report to get a new plan",
    remove: "Delete this plan", removeConfirm: "This can't be undone, and your notes will be deleted too. Delete it?",
    crisis: "What you wrote is worrying. If you are thinking about hurting yourself, please contact one of the resources below right now.", privacy: "Only you can see the plan and your notes. You can export or clear them in the privacy centre.",
  },
  ko: {
    title: "7일 계획", mine: "나의 7일 계획", lead: "하루에 작은 일 하나, 내 속도대로 하면 돼요. 며칠 쉬어도 돌아온 곳에서 이어 가면 돼요.",
    empty: "아직 계획이 없어요. 심층 리포트를 열면 내 답변에 맞춘 7일을 받을 수 있어요.", emptyGo: "검사 보러 가기", guest: "로그인하면 내 계획을 볼 수 있어요.",
    day: "{n}일째",
    kinds: {
      OBSERVE: { title: "내 방식 알아보기", body: "아직 아무것도 바꾸지 마세요. 오늘 ‘{label}’ 관련 순간을 하나 알아차리고 무슨 일이 있었는지 적어 보세요." },
      RECORD: { title: "실제 상황 하나 적기", body: "오늘 ‘{label}’ 관련 일이 생기면 누구와 무슨 일이 있었고 어떻게 했는지 적어 보세요. 그때 이렇게 해 볼 수도 있어요." },
      DO: { title: "새로운 말이나 방법 해 보기", body: "작은 상황에서 한 번만 해 보세요. 완벽하지 않아도 돼요." },
      FEEL: { title: "기분 살펴보기", body: "‘{label}’ 관련 순간의 앞뒤로 기분이 어떻게 달라졌는지 알아차려 보세요. 이런 점을 참고하세요." },
      REPEAT: { title: "가장 쉬웠던 일 다시 하기", body: "지난 며칠 중 가장 쉬웠던 일을 골라 한 번 더 해요." },
      REVIEW: { title: "한 주 돌아보기", body: "무엇이 도움이 됐고 무엇이 안 맞았나요? 계속하고 싶은 것 하나만 남겨도 충분해요." },
    },
    claim: "이 계획 받기", claimHint: "받은 뒤에는 리포트 열람 기간과 상관없이 계속 쓸 수 있어요.", go: "7일 계획 이어 하기", today: "오늘의 작은 한 걸음", todayGo: "하러 가기",
    feel: "해 보니 어땠나요? (안 골라도 돼요)", feelings: { EASIER: "조금 편했어요", SAME: "비슷해요", HARDER: "조금 어려웠어요" },
    note: "적어 두고 싶은 말 (없어도 돼요)", noteHint: "나만 볼 수 있어요.",
    done: "오늘 했어요", skip: "이날은 건너뛰기", save: "저장", edit: "고치기", rest: "오늘의 한 걸음을 마쳤어요. 다음은 {date}부터예요.", next: "다음 걸음", later: "그다음 날들", pace: "하루에 하나만. 건너뛰어도 괜찮아요.",
    state: { DONE: "했어요", SKIPPED: "건너뜀" }, active: "진행 중", finished: "마친 계획", progress: "{done}일 했고 {skipped}일 건너뜀",
    remind: "알려 드릴까요?", remindHint: "도쿄 시간이에요. 세 번 알려도 돌아오지 않으면 더 보내지 않아요. 계획 내용은 적지 않아요.", off: "알림 없음", hour: "{n}:00", mail: "메일로도 받기",
    end: "7일을 마쳤어요", count: "7일 중 {done}일을 했고 {skipped}일을 건너뛰었어요.", easier: "편했던 일", harder: "조금 어려웠던 일", none: "이번엔 느낌을 적지 않았어요. 어느 날이 가장 시작하기 쉬웠나요?",
    keep: "편했던 일을 하나 골라 다음 주에 한 번만 더 해 보세요. 어려웠던 건 잠시 놔둬도 돼요. 나와 안 맞는 걸 수도 있어요.", write: "일기에 적기",
    retest: "나중에 다시 해 볼까요?", retestHint: "너무 빨리 다시 하면 그날 기분이 많이 비쳐요. 2주 이상 지나면 변화가 더 잘 보여요.", retestIn: "{n}일 뒤에 알려 주세요", retestOn: "{date}에 다시 해 보라고 알려 드릴게요.", cancel: "알림 취소",
    again: "지금 다시 하기", fresh: "새 계획은 리포트에서 받을 수 있어요",
    remove: "이 계획 삭제", removeConfirm: "삭제하면 되돌릴 수 없고 적은 글도 함께 지워져요. 삭제할까요?",
    crisis: "적어 준 말이 걱정돼요. 지금 스스로를 해치고 싶은 마음이 든다면 바로 아래 도움받을 곳에 연락하세요.", privacy: "계획과 적은 글은 나만 볼 수 있어요. 개인정보 센터에서 내보내거나 지울 수 있어요.",
  },
};
