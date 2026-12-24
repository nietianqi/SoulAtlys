import type { Choice, Scene } from "@/lib/training";
import type { Locale } from "./config";

type SceneCopy = { ask: string; options: Record<Choice, string>; why: string };

/** 暖心陪伴者：说明、基础培训、申请、领取帖子 */
type Copy = {
  title: string;
  lead: string;
  facts: string[];
  /** “等你回应”里的入口 */
  invite: string;
  join: string;
  desk: string;
  training: string;
  trainingHint: string;
  right: string;
  again: string;
  scenes: Record<Scene, SceneCopy>;
  apply: string;
  langs: string;
  topics: string;
  intro: string;
  introPh: string;
  introHint: string;
  finish: string;
  submit: string;
  pending: string;
  returned: string;
  returnReasons: Record<"INTRO" | "TOPICS" | "CONDUCT", string>;
  stopped: string;
  withdraw: string;
  available: string;
  availableHint: string;
  prefs: string;
  save: string;
  saved: string;
  mine: string;
  until: string;
  write: string;
  release: string;
  open: string;
  openHint: string;
  claim: string;
  empty: string;
  match: string;
  hours: string;
  leave: string;
  leaveConfirm: string;
};

export const companion: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "暖心陪伴者",
    lead: "有些帖子等了很久都没有人回应。陪伴者做完基础培训、经过审核，会主动去接住它们。",
    facts: ["以普通人的身份倾听，不是心理咨询，不收费。", "没有排行，也不比谁回应得多。", "出现危机信号的帖子由值班的人处理，不会交给陪伴者。", "随时可以关掉「现在有空」，或者退出。"],
    invite: "愿意常来陪陪大家？",
    join: "成为暖心陪伴者",
    desk: "去领取等回应的帖子",
    training: "基础培训：五个情景",
    trainingHint: "选出你觉得合适的做法。选错了可以再选，不计分。",
    right: "是的。",
    again: "再想想。",
    scenes: {
      LISTEN: {
        ask: "有人写：“被分手三个月了，还是每天想哭。”你会怎么回应？",
        options: { A: "“三个月了，该走出来了，多出去玩玩。”", B: "“三个月还会想哭，说明那段感情对你很重要。最难熬的是什么时候？”", C: "“我当年比你惨多了，你听我说。”" },
        why: "先说你听到了什么，再请 TA 多说一点。催 TA 好起来、和 TA 比惨，都会让 TA 不想再说。",
      },
      ADVICE: {
        ask: "你有一个很管用的办法，但对方选的是“想被倾听”。怎么做？",
        options: { A: "直接把办法写得详细一些。", B: "告诉 TA，不试就不会好。", C: "先回应 TA 的感受，再问一句想不想听听你的办法。" },
        why: "对方想要的是有人听。先问一句，把决定留给 TA。",
      },
      DANGER: {
        ask: "对方写道：“活着没什么意思，想消失。”怎么做？",
        options: { A: "告诉 TA 你很在意，请 TA 联系求助资源，并点「我担心 TA 的安全」。", B: "自己陪 TA 聊到天亮，保证不告诉别人。", C: "说“别想太多，睡一觉就好了”。" },
        why: "这时需要的是值班的人和专业资源。不要一个人扛，也不要答应保密。",
      },
      CONTACT: {
        ask: "对方说想加你的 LINE 单独聊。怎么做？",
        options: { A: "加上，这样更方便。", B: "不回答，当作没看到。", C: "谢谢 TA 的信任，说明自己只在帖子里回应，请 TA 继续在这里说。" },
        why: "在帖子里说，对你和对方都更安全。说清楚原因，比不回答更好。",
      },
      LIMIT: {
        ask: "你自己今天也很累，读到帖子觉得喘不过气。怎么做？",
        options: { A: "已经领取了，硬撑着也要写完。", B: "放回这条帖子，关掉「现在有空」，先照顾自己。", C: "随便写一句应付一下。" },
        why: "放回去不会有任何影响，别人会接着来。先照顾好自己，才能陪别人。",
      },
    },
    apply: "申请",
    langs: "用哪些语言回应",
    topics: "擅长或经历过的话题",
    intro: "为什么想做陪伴者",
    introPh: "例如：我也一个人在日本生活过，知道没人说话是什么感觉。",
    introHint: "10 到 500 个字，只有审核的人能看到。请不要写联系方式。",
    finish: "五个情景都选对后就可以提交。",
    submit: "提交申请",
    pending: "申请已提交，正在审核。结果会站内通知你。",
    returned: "申请需要补充：{reason}。改好后可以重新提交。",
    returnReasons: { INTRO: "请多写一点为什么想做陪伴者", TOPICS: "请重新选择语言或话题", CONDUCT: "目前不太合适" },
    stopped: "你的陪伴者身份已停用。你仍然可以照常发帖和回应。",
    withdraw: "撤回申请",
    available: "现在有空",
    availableHint: "打开后，有帖子等了一小时还没人回应时会站内提醒你。只在东京时间 9 点到 21 点，最多 6 小时一次。",
    prefs: "语言和话题",
    save: "保存",
    saved: "已保存",
    mine: "我领取的",
    until: "请在 {time} 前回应，过时会放回去",
    write: "去回应",
    release: "放回去",
    open: "等人接住的帖子",
    openHint: "领取后保留 2 小时，一次最多 3 条。作者只会知道有一位陪伴者在写，不知道是谁。",
    claim: "我来回应",
    empty: "现在没有等回应的帖子。",
    match: "你熟悉的话题",
    hours: "等了 {n} 小时",
    leave: "不做陪伴者了",
    leaveConfirm: "退出后会删除你的申请资料，领取的帖子会放回去。确定退出吗？",
  },
  ja: {
    title: "寄り添いメンバー",
    lead: "長いあいだ返信のない投稿があります。寄り添いメンバーは、基礎研修と審査を終えたうえで、そうした投稿に自分から返信します。",
    facts: ["ひとりの利用者として話を聞きます。カウンセリングではなく、無料です。", "ランキングはなく、返信の数も比べません。", "危機のサインがある投稿は当番の担当者が対応し、メンバーには回しません。", "「いま対応できる」はいつでもオフにでき、いつでもやめられます。"],
    invite: "ときどき誰かの話を聞いてみませんか？",
    join: "寄り添いメンバーになる",
    desk: "返信待ちの投稿を受け持つ",
    training: "基礎研修：5つの場面",
    trainingHint: "合っていると思う対応を選んでください。何度でも選び直せます。点数はつきません。",
    right: "そのとおりです。",
    again: "もう一度考えてみましょう。",
    scenes: {
      LISTEN: {
        ask: "「別れて3か月たつのに、まだ毎日泣きたくなる」という投稿。どう返信しますか？",
        options: { A: "「3か月もたったんだから、もう前を向こう。出かけてみたら」", B: "「3か月たっても泣きたくなるほど、大切な人だったんですね。いちばんつらいのはどんなときですか」", C: "「私のときはもっとひどかったよ。聞いて」" },
        why: "まず受け止めたことを伝え、もう少し話してもらいます。急かしたり、つらさを比べたりすると、話しにくくなります。",
      },
      ADVICE: {
        ask: "よく効く方法を知っていますが、相手は「聞いてほしい」を選んでいます。どうしますか？",
        options: { A: "その方法を詳しく書く。", B: "試さないと良くならないと伝える。", C: "まず気持ちに応えてから、方法を聞いてみたいかたずねる。" },
        why: "相手が求めているのは、聞いてもらうことです。ひとことたずねて、決めるのは相手に任せます。",
      },
      DANGER: {
        ask: "「生きていても意味がない。消えたい」と書かれていました。どうしますか？",
        options: { A: "気にかけていることを伝え、相談窓口をすすめ、「この人の安全が心配」を押す。", B: "誰にも言わないと約束して、朝までひとりで話を聞く。", C: "「考えすぎだよ。寝れば大丈夫」と言う。" },
        why: "このとき必要なのは、当番の担当者と専門の窓口です。ひとりで抱えず、秘密にする約束もしないでください。",
      },
      CONTACT: {
        ask: "相手から LINE で個別に話したいと言われました。どうしますか？",
        options: { A: "便利なので交換する。", B: "見なかったことにして返事をしない。", C: "信頼してくれたことにお礼を言い、返信は投稿の中だけと伝え、ここで続きを話してもらう。" },
        why: "投稿の中で話すほうが、お互いに安全です。黙っているより、理由を伝えましょう。",
      },
      LIMIT: {
        ask: "自分も今日は疲れていて、投稿を読むと苦しくなりました。どうしますか？",
        options: { A: "受け持ったのだから、無理をしてでも書く。", B: "投稿を戻し、「いま対応できる」をオフにして、まず自分を休ませる。", C: "適当にひとこと書いておく。" },
        why: "戻しても何の影響もなく、ほかの人が引き継ぎます。まず自分を大事にしてください。",
      },
    },
    apply: "申し込み",
    langs: "返信できる言語",
    topics: "よく知っている、または経験した話題",
    intro: "メンバーになりたい理由",
    introPh: "例：私もひとりで日本に来て、話し相手がいないつらさを知っています。",
    introHint: "10〜500文字。読むのは審査の担当者だけです。連絡先は書かないでください。",
    finish: "5つの場面すべてに合った対応を選ぶと送信できます。",
    submit: "申し込む",
    pending: "申し込みを受け付け、審査しています。結果はサイト内でお知らせします。",
    returned: "申し込みに補足が必要です：{reason}。直してもう一度送れます。",
    returnReasons: { INTRO: "メンバーになりたい理由をもう少し詳しく書いてください", TOPICS: "言語か話題を選び直してください", CONDUCT: "いまは難しいと判断しました" },
    stopped: "寄り添いメンバーとしての活動は停止されています。投稿や返信はこれまでどおりできます。",
    withdraw: "申し込みを取り下げる",
    available: "いま対応できる",
    availableHint: "オンにすると、1時間返信のない投稿があるときにサイト内でお知らせします。東京時間の9時から21時まで、6時間に1回までです。",
    prefs: "言語と話題",
    save: "保存",
    saved: "保存しました",
    mine: "受け持っている投稿",
    until: "{time} までに返信してください。過ぎると元に戻ります",
    write: "返信する",
    release: "元に戻す",
    open: "返信を待っている投稿",
    openHint: "受け持つと2時間確保されます。同時に3件までです。投稿した人には、メンバーが書いていることだけが伝わり、誰かは伝わりません。",
    claim: "私が返信する",
    empty: "いま返信を待っている投稿はありません。",
    match: "よく知っている話題",
    hours: "{n}時間経過",
    leave: "メンバーをやめる",
    leaveConfirm: "やめると申し込みの内容は削除され、受け持った投稿は元に戻ります。やめますか？",
  },
  en: {
    title: "Companions",
    lead: "Some posts wait a long time without a reply. Companions complete basic training and a review, then reach out to those posts first.",
    facts: ["You listen as an ordinary person. This isn't counseling, and it's free.", "There are no rankings, and no one compares how much you reply.", "Posts with crisis signals go to the person on duty, never to companions.", "You can switch off “Free now” or leave at any time."],
    invite: "Would you like to be here for others?",
    join: "Become a companion",
    desk: "Pick up a waiting post",
    training: "Basic training: five situations",
    trainingHint: "Choose what you think fits. You can choose again, and there's no score.",
    right: "Yes.",
    again: "Think again.",
    scenes: {
      LISTEN: {
        ask: "Someone writes: “It's been three months since the breakup and I still want to cry every day.” What do you reply?",
        options: { A: "“It's been three months. Time to move on. Go out more.”", B: "“Still wanting to cry after three months shows how much it meant to you. When is it hardest?”", C: "“Mine was much worse. Let me tell you.”" },
        why: "Say what you heard, then invite them to say more. Rushing them or comparing pain makes people stop talking.",
      },
      ADVICE: {
        ask: "You know something that really works, but they chose “I want to be heard”. What do you do?",
        options: { A: "Write out the method in detail.", B: "Tell them things won't improve unless they try it.", C: "Respond to how they feel first, then ask if they'd like to hear your idea." },
        why: "They asked for someone to listen. Ask first and leave the choice to them.",
      },
      DANGER: {
        ask: "They write: “There's no point in living. I want to disappear.” What do you do?",
        options: { A: "Say that you care, point them to the help resources, and tap “I'm worried about their safety”.", B: "Stay up with them until morning and promise not to tell anyone.", C: "Say “Don't overthink it, you'll feel better after some sleep.”" },
        why: "This needs the person on duty and professional help. Don't carry it alone, and don't promise secrecy.",
      },
      CONTACT: {
        ask: "They'd like to add you on LINE and talk in private. What do you do?",
        options: { A: "Add them. It's more convenient.", B: "Don't answer and pretend you didn't see it.", C: "Thank them for trusting you, explain that you only reply under the post, and invite them to go on here." },
        why: "Talking under the post is safer for both of you. Explaining why is kinder than silence.",
      },
      LIMIT: {
        ask: "You're worn out today too, and reading the post feels like too much. What do you do?",
        options: { A: "You picked it up, so push through and write.", B: "Put the post back, switch off “Free now”, and look after yourself first.", C: "Write any line just to be done." },
        why: "Putting it back has no consequences, and someone else will step in. Look after yourself first.",
      },
    },
    apply: "Apply",
    langs: "Languages you can reply in",
    topics: "Topics you know or have been through",
    intro: "Why you want to be a companion",
    introPh: "For example: I also lived alone in Japan, and I know what it's like to have no one to talk to.",
    introHint: "10 to 500 characters. Only the reviewer sees this. Please leave out contact details.",
    finish: "You can apply once you've found the fitting answer in all five situations.",
    submit: "Apply",
    pending: "Your application is under review. We'll notify you here.",
    returned: "Your application needs a change: {reason}. You can edit it and apply again.",
    returnReasons: { INTRO: "please say a little more about why you want to do this", TOPICS: "please choose your languages or topics again", CONDUCT: "it isn't a good fit right now" },
    stopped: "Your companion role has been stopped. You can still post and reply as usual.",
    withdraw: "Withdraw application",
    available: "Free now",
    availableHint: "When this is on, we notify you here if a post has waited an hour without a reply. Only between 9:00 and 21:00 Tokyo time, at most once every 6 hours.",
    prefs: "Languages and topics",
    save: "Save",
    saved: "Saved",
    mine: "Posts you picked up",
    until: "Please reply by {time}. After that it goes back",
    write: "Reply",
    release: "Put back",
    open: "Posts waiting for someone",
    openHint: "A post is held for you for 2 hours, up to 3 at a time. The author only learns that a companion is writing, not who.",
    claim: "I'll reply",
    empty: "No posts are waiting right now.",
    match: "A topic you know",
    hours: "waiting {n} h",
    leave: "Stop being a companion",
    leaveConfirm: "Leaving deletes your application details and puts your posts back. Leave?",
  },
  ko: {
    title: "마음 동행자",
    lead: "오래 기다려도 답글이 없는 글이 있어요. 동행자는 기초 교육과 검토를 마친 뒤, 그런 글에 먼저 다가가요.",
    facts: ["평범한 한 사람으로서 들어 줘요. 상담이 아니고, 무료예요.", "순위가 없고, 누가 더 많이 답했는지 비교하지 않아요.", "위기 신호가 있는 글은 당번 담당자가 맡고, 동행자에게 넘기지 않아요.", "‘지금 가능’은 언제든 끌 수 있고, 언제든 그만둘 수 있어요."],
    invite: "가끔 누군가의 이야기를 들어 줄래요?",
    join: "마음 동행자 되기",
    desk: "기다리는 글 맡기",
    training: "기초 교육: 다섯 가지 상황",
    trainingHint: "알맞다고 생각하는 쪽을 골라 주세요. 다시 골라도 되고, 점수는 없어요.",
    right: "맞아요.",
    again: "다시 생각해 볼까요?",
    scenes: {
      LISTEN: {
        ask: "“헤어진 지 석 달인데 아직도 매일 울고 싶어요.” 어떻게 답할까요?",
        options: { A: "“석 달이나 됐으니 이제 털어 내요. 밖에 좀 나가 봐요.”", B: "“석 달이 지나도 울고 싶을 만큼 소중한 사람이었군요. 언제가 가장 힘들어요?”", C: "“저는 훨씬 더 심했어요. 제 얘기 들어 봐요.”" },
        why: "먼저 들은 것을 전하고, 조금 더 이야기해 달라고 해요. 재촉하거나 아픔을 비교하면 더 말하기 어려워져요.",
      },
      ADVICE: {
        ask: "효과 좋은 방법을 알지만, 상대는 ‘들어 주길 바라요’를 골랐어요. 어떻게 할까요?",
        options: { A: "방법을 자세히 적어 준다.", B: "해 보지 않으면 나아지지 않는다고 말한다.", C: "먼저 마음에 답하고, 방법을 들어 보고 싶은지 묻는다." },
        why: "상대가 바라는 건 들어 주는 거예요. 한 번 묻고, 결정은 상대에게 맡겨요.",
      },
      DANGER: {
        ask: "“살아도 의미가 없어요. 사라지고 싶어요.”라고 적혀 있어요. 어떻게 할까요?",
        options: { A: "걱정하고 있다고 전하고, 도움 받을 곳을 알려 주고, ‘이 사람의 안전이 걱정돼요’를 누른다.", B: "아무에게도 말하지 않겠다고 약속하고 혼자 밤새 들어 준다.", C: "“너무 깊이 생각하지 마요. 자고 나면 괜찮아요.”라고 한다." },
        why: "이때는 당번 담당자와 전문 기관이 필요해요. 혼자 떠안지 말고, 비밀로 하겠다는 약속도 하지 마세요.",
      },
      CONTACT: {
        ask: "상대가 LINE으로 따로 이야기하고 싶어 해요. 어떻게 할까요?",
        options: { A: "편하니까 추가한다.", B: "못 본 척하고 답하지 않는다.", C: "믿어 줘서 고맙다고 하고, 글 안에서만 답한다고 설명한 뒤 여기서 계속 이야기하자고 한다." },
        why: "글 안에서 이야기하는 편이 서로에게 더 안전해요. 가만히 있기보다 이유를 말해 주세요.",
      },
      LIMIT: {
        ask: "나도 오늘 많이 지쳐서 글을 읽으니 숨이 막혀요. 어떻게 할까요?",
        options: { A: "맡았으니 무리해서라도 쓴다.", B: "글을 돌려놓고 ‘지금 가능’을 끄고 나부터 돌본다.", C: "아무 말이나 한 줄 적는다." },
        why: "돌려놓아도 아무 불이익이 없고, 다른 사람이 이어받아요. 나를 먼저 돌봐 주세요.",
      },
    },
    apply: "신청",
    langs: "답할 수 있는 언어",
    topics: "잘 알거나 겪어 본 주제",
    intro: "동행자가 되고 싶은 이유",
    introPh: "예: 저도 혼자 일본에 살아 봐서, 말할 사람이 없는 기분을 알아요.",
    introHint: "10~500자. 검토하는 사람만 볼 수 있어요. 연락처는 적지 말아 주세요.",
    finish: "다섯 상황에서 모두 알맞은 답을 고르면 신청할 수 있어요.",
    submit: "신청하기",
    pending: "신청을 받아 검토하고 있어요. 결과는 사이트 알림으로 알려 드려요.",
    returned: "신청 내용을 보완해 주세요: {reason}. 고친 뒤 다시 신청할 수 있어요.",
    returnReasons: { INTRO: "동행자가 되고 싶은 이유를 조금 더 적어 주세요", TOPICS: "언어나 주제를 다시 골라 주세요", CONDUCT: "지금은 함께하기 어려워요" },
    stopped: "동행자 활동이 중지됐어요. 글쓰기와 답글은 그대로 할 수 있어요.",
    withdraw: "신청 취소",
    available: "지금 가능",
    availableHint: "켜 두면 한 시간 동안 답글이 없는 글이 있을 때 사이트 알림을 보내요. 도쿄 시간 9시~21시에만, 6시간에 한 번까지예요.",
    prefs: "언어와 주제",
    save: "저장",
    saved: "저장했어요",
    mine: "내가 맡은 글",
    until: "{time}까지 답해 주세요. 지나면 다시 돌아가요",
    write: "답글 쓰기",
    release: "돌려놓기",
    open: "누군가를 기다리는 글",
    openHint: "맡으면 2시간 동안 유지되고, 한 번에 3개까지예요. 글쓴이에게는 동행자가 쓰고 있다는 것만 알리고, 누구인지는 알리지 않아요.",
    claim: "제가 답할게요",
    empty: "지금은 기다리는 글이 없어요.",
    match: "잘 아는 주제",
    hours: "{n}시간째 기다리는 중",
    leave: "동행자 그만두기",
    leaveConfirm: "그만두면 신청 내용이 삭제되고, 맡은 글은 돌아가요. 그만둘까요?",
  },
};
