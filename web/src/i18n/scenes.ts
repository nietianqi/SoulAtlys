import type { Scene } from "@/lib/matter";
import type { Locale } from "./config";

type SceneText = { name: string; example: string; ask: string; step: string };

type Copy = {
  /** 两个入口（首页、探索页、每日一牌结果页共用） */
  today: string;
  todaySub: string;
  seeToday: string;
  title: string;
  sub: string;
  which: string;
  write: string;
  writeHint: string;
  draw: string;
  drawing: string;
  rule: string;
  scenes: Record<Scene, SceneText>;
  crisis: string;
  checkFailed: string;
  onMatter: string;
  think: string;
  step: string;
  /** 约好回来看看 */
  back: string;
  backHint: string;
  days: string;
  justKeep: string;
  mailHint: string;
  guest: string;
  signin: string;
  booked: string;
  bookedMail: string;
  notBooked: string;
  change: string;
  cancel: string;
  /** 问后续 */
  follow: string;
  followNow: string;
  outcomes: { BETTER: string; SAME: string; HARDER: string; OVER: string };
  replies: { BETTER: string; SAME: string; HARDER: string; OVER: string };
  note: string;
  again: string;
  noAgain: string;
  submit: string;
  tell: string;
  /** 再抽一张 */
  redraw: string;
  redrawHint: string;
  tomorrow: string;
  earlier: string;
  /** 列表 */
  list: string;
  listEmpty: string;
  untitled: string;
  waiting: string;
  over: string;
  remove: string;
  removeConfirm: string;
  gone: string;
  /** 每日一牌结果页 */
  bridge: string;
  bridgeGo: string;
  place: string;
  placed: string;
  /** 昨天的牌 */
  echo: string;
  echoYes: string;
  echoNo: string;
  echoThanks: string;
  /** 自动记下 */
  keep: string;
  keepHint: string;
  keepYes: string;
  keepNo: string;
  keepSwitch: string;
  calendarNote: string;
};

/** 问一件事、问后续和首页回看的文案。场景代码和服务端 MatterService.Scene 一致 */
export const scenes: Record<Locale, Copy> = {
  "zh-Hans": {
    today: "今天的牌",
    todaySub: "每天一张，十秒看完",
    seeToday: "看看今天抽到的牌",
    title: "问一件事",
    sub: "心里有事，为它抽一张",
    which: "是哪方面的事？",
    write: "想写就写一句（可以不写）",
    writeHint: "也可以只在心里想着它。写下的话在你保存之后才会存进自己的记录，不会公开。",
    draw: "为这件事抽一张",
    drawing: "想着这件事，正在洗牌",
    rule: "每件事一张牌，不占今天的次数；有了新进展才能再抽。",
    scenes: {
      CRUSH: { name: "心动", example: "例如：要不要约那个人见面", ask: "怎样发出一次让对方容易拒绝的邀请？", step: "只邀请一次，给对方选择的时间。" },
      TOGETHER: { name: "相处", example: "例如：最近说话越来越少", ask: "最近哪件小事让我感到被珍惜？", step: "告诉对方一件具体感谢的事。" },
      CONFLICT: { name: "分歧", example: "例如：为了花钱的事吵了一架", ask: "把一句指责换成请求，我会怎么说？", step: "先说看到的事实，再说自己的需要。" },
      LETGO: { name: "放下", example: "例如：分开以后还是会想起", ask: "我想为自己找回哪一段时间？", step: "给自己安排一次不看消息的散步。" },
      JOB: { name: "工作选择", example: "例如：要不要接受新的工作", ask: "如果只能保留一个条件，我最不想放弃哪一个？", step: "写下两个选项各一个最想问清楚的问题，先去问一个。" },
      STUDY: { name: "学习和考试", example: "例如：离考试还有一个月，总觉得来不及", ask: "剩下的时间里，哪一块补上以后，我会最安心？", step: "把最没把握的一块写下来，今天先学二十五分钟。" },
      PEOPLE: { name: "人际", example: "例如：朋友好像在疏远我", ask: "这件事里，哪些是我看到的，哪些是我猜的？", step: "挑一处猜测，找机会直接问一句。" },
      UNSURE: { name: "说不清", example: "例如：说不上来，就是心里不踏实", ask: "如果这种感觉会说话，它想提醒我什么？", step: "给它起一个名字，写下来，先不急着解决。" },
    },
    crisis: "先不抽牌了。如果你现在有伤害自己的想法，请马上联系下面的求助资源。你不必一个人扛着。",
    checkFailed: "暂时无法检查内容，请稍后再试。",
    onMatter: "放到这件事上",
    think: "可以想一想",
    step: "可以做的一小步",
    back: "过几天回来看看？",
    backHint: "到时候只问你一句：那件事后来怎么样了。",
    days: "{n} 天后",
    justKeep: "只记下，不提醒",
    mailHint: "站内通知和邮件只说有一件事约好回来看看，不含你写的内容。",
    guest: "登录后才能记下这件事，牌不会变。",
    signin: "登录并记下",
    booked: "约好 {date} 回来看看",
    bookedMail: "约好 {date} 回来看看，会发邮件",
    notBooked: "没有约回看的日子",
    change: "改日子",
    cancel: "不用提醒了",
    follow: "那件事后来怎么样了？",
    followNow: "说说后来怎么样了",
    outcomes: { BETTER: "好转了", SAME: "没变化", HARDER: "更难了", OVER: "过去了" },
    replies: {
      BETTER: "有进展了。记住是哪一步起了作用，下次还能用上。",
      SAME: "没变化也很正常，有些事需要时间，不用急着再问一次。",
      HARDER: "这几天不容易。先照顾好自己，不用一个人扛着。",
      OVER: "这件事告一段落了。它会留在牌历里，想看的时候随时能看。",
    },
    note: "想补一句的话（可以不写）",
    again: "再约一次？",
    noAgain: "先不约",
    submit: "记下",
    tell: "说说看",
    redraw: "再抽一张",
    redrawHint: "这件事有了新进展，可以为它再抽一张。",
    tomorrow: "今天已经为它抽过了，明天起可以再抽一张。",
    earlier: "之前的牌",
    list: "问过的事",
    listEmpty: "还没有问过的事。心里有事的时候，可以为它抽一张。",
    untitled: "没写下来的一件事",
    waiting: "{date} 回来看看",
    over: "已经过去",
    remove: "删掉这件事",
    removeConfirm: "删掉这件事和它的牌？删掉后找不回来。",
    gone: "这件事已经删掉了，或者不在这个账号里。",
    bridge: "想到一件具体的事？",
    bridgeGo: "为它单独抽一张",
    place: "放到这件事上看看",
    placed: "今天的牌放到这件事上",
    echo: "昨天的「{card}」，后来有没有共鸣？",
    echoYes: "有共鸣",
    echoNo: "没什么感觉",
    echoThanks: "记下了。",
    keep: "以后都帮你记下吗？",
    keepHint: "每日一牌会自动收进牌历，问过的事也会留着。只有自己能看到，随时可以在牌历里关掉或删除。",
    keepYes: "都记下",
    keepNo: "不用，我自己选",
    keepSwitch: "自动记下每日一牌和问过的事",
    calendarNote: "只有自己能看到。每日一牌只记日期、牌名和有没有共鸣；问过的事会记下你写的那句话。",
  },
  ja: {
    today: "今日のカード",
    todaySub: "1日1枚、10秒で読める",
    seeToday: "今日引いたカードを見る",
    title: "気になることを聞く",
    sub: "その件のために1枚引く",
    which: "どんなことですか？",
    write: "書きたければひとことだけ（書かなくても大丈夫）",
    writeHint: "心の中で思い浮かべるだけでも構いません。書いた内容は、保存したときに自分の記録にだけ残ります。公開されません。",
    draw: "このことのために1枚引く",
    drawing: "そのことを思い浮かべながら、カードを切っています",
    rule: "1つのことにつき1枚です。今日の一枚の回数には入りません。動きがあったら、もう1枚引けます。",
    scenes: {
      CRUSH: { name: "気になる人", example: "例：あの人を食事に誘うかどうか", ask: "断っても大丈夫だと伝わる誘い方は？", step: "一度だけ誘って、考える時間を渡そう。" },
      TOGETHER: { name: "お付き合い", example: "例：最近、会話が減ってきた", ask: "大切にされたと感じた小さな出来事は？", step: "感謝していることを一つ伝えよう。" },
      CONFLICT: { name: "すれ違い", example: "例：お金のことで言い合いになった", ask: "責めずにお願いするなら何と言う？", step: "事実を述べてから希望を伝えよう。" },
      LETGO: { name: "手放す", example: "例：別れたあとも思い出してしまう", ask: "自分のためにどんな時間を取り戻したい？", step: "通知を見ずに散歩してみよう。" },
      JOB: { name: "仕事の選択", example: "例：新しい仕事を受けるかどうか", ask: "条件を一つだけ残せるとしたら、どれを手放したくない？", step: "それぞれの選択肢について確かめたいことを一つずつ書き、まず一つ聞いてみよう。" },
      STUDY: { name: "勉強・試験", example: "例：試験まであと1か月、間に合う気がしない", ask: "残りの時間で、どこを固めたらいちばん安心できる？", step: "いちばん自信のないところを書き出して、今日は25分だけ取り組んでみよう。" },
      PEOPLE: { name: "人間関係", example: "例：友だちに距離を置かれている気がする", ask: "この中で、実際に見たことと、自分の想像はどれ？", step: "想像している点を一つ選び、機会を見て直接聞いてみよう。" },
      UNSURE: { name: "うまく言えない", example: "例：理由はわからないけれど落ち着かない", ask: "この気持ちが話せるとしたら、何を知らせようとしている？", step: "その気持ちに名前をつけて書いてみよう。今すぐ解決しなくて大丈夫。" },
    },
    crisis: "カードはいったんお休みします。いま自分を傷つけたい気持ちがあるなら、下の相談先にすぐ連絡してください。ひとりで抱えこまなくて大丈夫です。",
    checkFailed: "内容を確認できませんでした。しばらくしてからもう一度お試しください。",
    onMatter: "このことに当てはめると",
    think: "考えてみたいこと",
    step: "できそうな小さな一歩",
    back: "数日後にふりかえりますか？",
    backHint: "そのとき「あの件はその後どうなりましたか」とひとことだけ聞きます。",
    days: "{n}日後",
    justKeep: "保存だけする",
    mailHint: "アプリ内のお知らせもメールも、ふりかえりのお約束があることだけをお伝えします。書いた内容は含みません。",
    guest: "ログインすると、このことを保存できます。カードは変わりません。",
    signin: "ログインして保存",
    booked: "{date} にふりかえる予定です",
    bookedMail: "{date} にふりかえる予定です（メールでもお知らせ）",
    notBooked: "ふりかえる日は決めていません",
    change: "日を変える",
    cancel: "お知らせをやめる",
    follow: "あの件はその後どうなりましたか？",
    followNow: "その後を書く",
    outcomes: { BETTER: "よくなった", SAME: "変わらない", HARDER: "つらくなった", OVER: "もう済んだ" },
    replies: {
      BETTER: "動きがあったのですね。何が役に立ったか覚えておくと、次にも使えます。",
      SAME: "変わらないのも自然なことです。時間がかかることもあるので、急いで聞き直さなくて大丈夫です。",
      HARDER: "大変な数日でしたね。まず自分をいたわって、ひとりで抱えこまないでください。",
      OVER: "このことはひと区切りです。カレンダーに残るので、いつでも見返せます。",
    },
    note: "ひとこと添えるなら（書かなくても大丈夫）",
    again: "もう一度ふりかえりますか？",
    noAgain: "決めない",
    submit: "記録する",
    tell: "話してみる",
    redraw: "もう1枚引く",
    redrawHint: "動きがあったので、このことのためにもう1枚引けます。",
    tomorrow: "今日はもう引いたので、明日からもう1枚引けます。",
    earlier: "これまでのカード",
    list: "聞いたこと",
    listEmpty: "まだありません。気になることがあるときに、1枚引いてみてください。",
    untitled: "書かずに引いたこと",
    waiting: "{date} にふりかえる",
    over: "もう済んだ",
    remove: "このことを削除",
    removeConfirm: "このこととカードを削除しますか？元に戻せません。",
    gone: "このことは削除されたか、このアカウントのものではありません。",
    bridge: "思い浮かんだことがありますか？",
    bridgeGo: "そのことのために1枚引く",
    place: "このことに当てはめてみる",
    placed: "今日のカードをこのことに当てはめると",
    echo: "昨日の「{card}」、思い当たることはありましたか？",
    echoYes: "あった",
    echoNo: "特になかった",
    echoThanks: "記録しました。",
    keep: "これからも自動で残しますか？",
    keepHint: "今日の一枚はカレンダーに、聞いたことは記録に自動で残ります。見られるのは自分だけで、カレンダーからいつでもオフにしたり削除したりできます。",
    keepYes: "自動で残す",
    keepNo: "自分で選ぶ",
    keepSwitch: "今日の一枚と聞いたことを自動で残す",
    calendarNote: "見られるのは自分だけです。今日の一枚は日付とカード名、思い当たったかどうかだけ、聞いたことは書いたひとことも残ります。",
  },
  en: {
    today: "Today's card",
    todaySub: "One a day, ten seconds",
    seeToday: "See the card you drew today",
    title: "Ask a question",
    sub: "Draw a card just for it",
    which: "What is it about?",
    write: "Add a line if you like (optional)",
    writeHint: "You can also just hold it in mind. What you write is stored in your own record only after you save it, and it is never public.",
    draw: "Draw a card for this",
    drawing: "Keep it in mind while the cards are shuffled",
    rule: "One card for each matter, separate from your daily card. You can draw again once something has changed.",
    scenes: {
      CRUSH: { name: "Attraction", example: "e.g. Should I ask them out?", ask: "How could I invite someone while leaving room for a no?", step: "Invite once and leave time for a reply." },
      TOGETHER: { name: "Together", example: "e.g. We talk less and less lately", ask: "What small moment made me feel appreciated?", step: "Name one thing you appreciated." },
      CONFLICT: { name: "Conflict", example: "e.g. We argued about money", ask: "How could I turn a complaint into a request?", step: "Describe what happened before asking for what you need." },
      LETGO: { name: "Letting go", example: "e.g. I still think about them", ask: "What time would I like to reclaim for myself?", step: "Take a walk without checking messages." },
      JOB: { name: "Work choice", example: "e.g. Should I take the new job?", ask: "If I could keep only one condition, which would I not give up?", step: "Write one question for each option, then go and ask one of them." },
      STUDY: { name: "Study & exams", example: "e.g. The exam is a month away and I feel behind", ask: "With the time I have left, which part would I feel calmest having covered?", step: "Write down the part you're least sure of and give it 25 minutes today." },
      PEOPLE: { name: "People", example: "e.g. A friend seems distant", ask: "Which parts did I see, and which parts am I guessing?", step: "Pick one guess and find a moment to ask about it directly." },
      UNSURE: { name: "Hard to say", example: "e.g. I just feel uneasy", ask: "If this feeling could speak, what would it want me to notice?", step: "Give it a name and write it down. It doesn't need solving yet." },
    },
    crisis: "Let's leave the cards for now. If you are thinking about hurting yourself, please contact one of the resources below right away. You don't have to carry this alone.",
    checkFailed: "We couldn't check the text right now. Please try again later.",
    onMatter: "For this matter",
    think: "Something to think about",
    step: "One small step",
    back: "Check back in a few days?",
    backHint: "We'll ask just one thing: how did it go?",
    days: "In {n} days",
    justKeep: "Save without a reminder",
    mailHint: "The in-app notice and the email only say that you planned to check back. They never include what you wrote.",
    guest: "Sign in to save this. Your card stays the same.",
    signin: "Sign in and save",
    booked: "Checking back on {date}",
    bookedMail: "Checking back on {date}, with an email",
    notBooked: "No check-back date set",
    change: "Change date",
    cancel: "Cancel reminder",
    follow: "How did it go?",
    followNow: "Say how it went",
    outcomes: { BETTER: "Better", SAME: "No change", HARDER: "Harder", OVER: "It's over" },
    replies: {
      BETTER: "Something moved. Remember what helped, so you can use it again.",
      SAME: "No change is normal. Some things take time, and there's no rush to ask again.",
      HARDER: "These days sound hard. Take care of yourself first. You don't have to carry this alone.",
      OVER: "This one is closed. It stays in your card calendar whenever you want to look back.",
    },
    note: "Add a line if you like (optional)",
    again: "Check back again?",
    noAgain: "Not now",
    submit: "Save",
    tell: "Tell us",
    redraw: "Draw again",
    redrawHint: "Something has changed, so you can draw another card for this.",
    tomorrow: "You already drew for this today. You can draw again from tomorrow.",
    earlier: "Earlier cards",
    list: "Things you asked about",
    listEmpty: "Nothing here yet. When something is on your mind, draw a card for it.",
    untitled: "Something you kept to yourself",
    waiting: "Check back {date}",
    over: "It's over",
    remove: "Delete this",
    removeConfirm: "Delete this and its cards? This can't be undone.",
    gone: "This was deleted, or it belongs to another account.",
    bridge: "Something specific on your mind?",
    bridgeGo: "Draw a card just for it",
    place: "See it with this in mind",
    placed: "Today's card, with this in mind",
    echo: "Did yesterday's card, {card}, ring true?",
    echoYes: "It did",
    echoNo: "Not really",
    echoThanks: "Noted.",
    keep: "Save these for you from now on?",
    keepHint: "Daily cards will go into your card calendar, and things you ask about will be kept. Only you can see them. Turn this off or delete them in the calendar at any time.",
    keepYes: "Save them all",
    keepNo: "I'll choose",
    keepSwitch: "Save daily cards and things I ask about",
    calendarNote: "Only you can see this. Daily cards keep the date, the card and whether it rang true. Things you asked about also keep the line you wrote.",
  },
  ko: {
    today: "오늘의 카드",
    todaySub: "하루 한 장, 10초면 충분해요",
    seeToday: "오늘 뽑은 카드 보기",
    title: "고민 하나 물어보기",
    sub: "그 일을 위해 한 장 뽑기",
    which: "어떤 일인가요?",
    write: "적고 싶다면 한 줄만 (안 적어도 돼요)",
    writeHint: "마음속으로만 떠올려도 괜찮아요. 적은 내용은 저장한 뒤에만 내 기록에 남고, 공개되지 않아요.",
    draw: "이 일을 위해 한 장 뽑기",
    drawing: "그 일을 떠올리는 동안 카드를 섞고 있어요",
    rule: "한 가지 일에 한 장이에요. 오늘의 카드 횟수에는 들어가지 않아요. 변화가 생기면 다시 뽑을 수 있어요.",
    scenes: {
      CRUSH: { name: "설렘", example: "예: 그 사람에게 만나자고 할까", ask: "거절해도 편한 초대는 어떻게 할까요?", step: "한 번 권하고 기다려요." },
      TOGETHER: { name: "연애 중", example: "예: 요즘 대화가 줄었어요", ask: "어떤 순간에 존중받았나요?", step: "고마운 일 하나를 말해 보세요." },
      CONFLICT: { name: "갈등", example: "예: 돈 문제로 다퉜어요", ask: "비난 대신 부탁으로 어떻게 표현할까요?", step: "사실을 말한 뒤 원하는 것을 전해요." },
      LETGO: { name: "놓아주기", example: "예: 헤어진 뒤에도 자꾸 생각나요", ask: "나를 위해 어떤 시간을 되찾고 싶나요?", step: "메시지를 보지 않고 산책해요." },
      JOB: { name: "일 선택", example: "예: 새 일자리를 받아들일까", ask: "조건을 하나만 남길 수 있다면 무엇을 놓치고 싶지 않나요?", step: "선택지마다 확인하고 싶은 질문을 하나씩 적고, 먼저 하나를 물어보세요." },
      STUDY: { name: "공부·시험", example: "예: 시험이 한 달 남았는데 늦은 것 같아요", ask: "남은 시간에 어떤 부분을 채우면 가장 마음이 놓일까요?", step: "가장 자신 없는 부분을 적고, 오늘은 25분만 공부해 보세요." },
      PEOPLE: { name: "인간관계", example: "예: 친구가 멀어진 것 같아요", ask: "이 일에서 직접 본 것은 무엇이고, 짐작한 것은 무엇인가요?", step: "짐작한 것 하나를 골라 기회가 될 때 직접 물어보세요." },
      UNSURE: { name: "말로 하기 어려움", example: "예: 이유 없이 마음이 불편해요", ask: "이 느낌이 말을 한다면 무엇을 알려 주고 싶을까요?", step: "이 느낌에 이름을 붙여 적어 보세요. 바로 해결하지 않아도 돼요." },
    },
    crisis: "카드는 잠시 쉬어 갈게요. 지금 스스로를 해치고 싶은 생각이 든다면 아래 도움 창구에 바로 연락해 주세요. 혼자 견디지 않아도 돼요.",
    checkFailed: "지금은 내용을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.",
    onMatter: "이 일에 비추어 보면",
    think: "생각해 볼 것",
    step: "해 볼 만한 작은 한 걸음",
    back: "며칠 뒤에 다시 볼까요?",
    backHint: "그때 “그 일은 그 뒤로 어떻게 됐나요?”라고 한 번만 물어볼게요.",
    days: "{n}일 뒤",
    justKeep: "알림 없이 저장",
    mailHint: "앱 알림과 이메일에는 다시 보기로 한 일이 있다는 말만 적고, 적은 내용은 넣지 않아요.",
    guest: "로그인하면 이 일을 저장할 수 있어요. 카드는 바뀌지 않아요.",
    signin: "로그인하고 저장",
    booked: "{date}에 다시 보기로 했어요",
    bookedMail: "{date}에 다시 보기로 했어요 (이메일로도 알림)",
    notBooked: "다시 볼 날을 정하지 않았어요",
    change: "날짜 바꾸기",
    cancel: "알림 취소",
    follow: "그 일은 그 뒤로 어떻게 됐나요?",
    followNow: "그 뒤의 이야기 남기기",
    outcomes: { BETTER: "나아졌어요", SAME: "그대로예요", HARDER: "더 힘들어요", OVER: "지나갔어요" },
    replies: {
      BETTER: "변화가 있었네요. 무엇이 도움이 됐는지 기억해 두면 다음에도 쓸 수 있어요.",
      SAME: "그대로여도 자연스러운 일이에요. 시간이 필요한 일도 있으니 서둘러 다시 묻지 않아도 돼요.",
      HARDER: "힘든 며칠이었겠어요. 먼저 자신을 돌보고, 혼자 견디지 않아도 돼요.",
      OVER: "이 일은 일단락됐어요. 카드 달력에 남아 있으니 언제든 다시 볼 수 있어요.",
    },
    note: "한 줄 덧붙이기 (안 적어도 돼요)",
    again: "한 번 더 다시 볼까요?",
    noAgain: "정하지 않기",
    submit: "남기기",
    tell: "이야기하기",
    redraw: "한 장 더 뽑기",
    redrawHint: "변화가 생겨서 이 일을 위해 한 장 더 뽑을 수 있어요.",
    tomorrow: "오늘은 이미 뽑았어요. 내일부터 한 장 더 뽑을 수 있어요.",
    earlier: "지난 카드",
    list: "물어본 일",
    listEmpty: "아직 없어요. 마음에 걸리는 일이 있을 때 한 장 뽑아 보세요.",
    untitled: "적지 않고 물어본 일",
    waiting: "{date}에 다시 보기",
    over: "지나간 일",
    remove: "이 일 삭제",
    removeConfirm: "이 일과 카드를 삭제할까요? 되돌릴 수 없어요.",
    gone: "삭제됐거나 이 계정의 기록이 아니에요.",
    bridge: "떠오르는 일이 있나요?",
    bridgeGo: "그 일을 위해 한 장 뽑기",
    place: "이 일에 비추어 보기",
    placed: "오늘의 카드를 이 일에 비추어 보면",
    echo: "어제의 ‘{card}’, 와닿는 일이 있었나요?",
    echoYes: "있었어요",
    echoNo: "별로 없었어요",
    echoThanks: "남겨 뒀어요.",
    keep: "앞으로 자동으로 남길까요?",
    keepHint: "오늘의 카드는 카드 달력에, 물어본 일은 기록에 자동으로 남아요. 나만 볼 수 있고, 카드 달력에서 언제든 끄거나 삭제할 수 있어요.",
    keepYes: "모두 남기기",
    keepNo: "직접 고를게요",
    keepSwitch: "오늘의 카드와 물어본 일을 자동으로 남기기",
    calendarNote: "나만 볼 수 있어요. 오늘의 카드는 날짜, 카드 이름, 와닿았는지만 남고, 물어본 일은 적은 한 줄도 함께 남아요.",
  },
};
