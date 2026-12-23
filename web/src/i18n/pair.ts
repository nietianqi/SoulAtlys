import type { PairState, Relation } from "@/lib/pair";
import type { Locale } from "./config";

type Copy = {
  title: string; tag: string; lead: string; how: string; steps: [string, string, string]; relation: string; relations: Record<Relation, string>;
  start: string; mine: string; waiting: string; states: Record<PairState, string>; guest: string;
  progress: string; prev: string; last: string; lastBody: string; name: string; nameHint: string; answers: string; submit: string; loginFirst: string; login: string;
  agree: string; agreeHint: string; adult: string;
  invited: string; invitedAnon: string; inviteBody: string; own: string; ownGo: string; begin: string; free: string;
  sent: string; sentBody: string; until: string; share: string; copy: string; copied: string; shareText: string; expired: string; renew: string;
  askMe: string; askMeBody: string; agreeGo: string; later: string; askThem: string; askThemBody: string; withdraw: string; withdrawHint: string;
  result: string; you: string; same: Record<"HIGH" | "LOW" | "DIFF" | "MIX", string>; first: string; tryIt: string; give: string; take: string; none: string;
  own5: string; care: string; note: string; safe: string; safeGo: string; privacy: string; remove: string; leave: string; removeConfirm: string; leaveConfirm: string; again: string;
};

/** 双人关系测评。不打匹配分，也不说谁对谁错；收回同意后，另一个人只看到“等对方同意” */
export const pairCopy: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "双人关系测评", tag: "两个人 · 18 题 · 约 4 分钟", lead: "两个人各自作答，看看你们在说话、陪伴、空间、和好、钱这几件事上哪里像、哪里不一样，再挑一件小事一起试。",
    how: "怎么做", steps: ["你先答 18 题，拿到一个邀请链接。", "把链接发给对方，对方自己答。", "两个人都同意后，一起看共同报告。"],
    relation: "你们是", relations: { PARTNER: "情侣", SPOUSE: "夫妻", FRIEND: "朋友", FAMILY: "家人" },
    start: "开始作答", mine: "我参加过的", waiting: "还没有人作答",
    states: { INVITED: "等对方作答", EXPIRED: "链接已失效", MINE: "等你同意", THEIRS: "等对方同意", READY: "可以看报告" }, guest: "登录后才能看到这份测评。",
    progress: "第 {i} / {n} 题", prev: "上一题", last: "最后一步", lastBody: "你选的每个答案只有你自己知道。对方只会看到你在每一项上大致偏哪边。",
    name: "给对方看的称呼", nameHint: "写一个对方认得出的，最多 20 个字。", answers: "看看我的回答", submit: "提交", loginFirst: "登录后才能提交，答案会留着。", login: "去登录",
    agree: "同意和对方一起看共同报告", agreeHint: "也可以先不勾，答完再决定。同意以后随时能收回。", adult: "两个人都需要年满 18 岁。",
    invited: "{name} 想和你一起做一份测评", invitedAnon: "一份双人测评的邀请", inviteBody: "一共 18 题，约 4 分钟。按你自己的想法答就好，不用猜对方想看到什么。不想做也没关系，对方不会收到通知。",
    own: "这是你自己发出的邀请。把链接发给对方，由对方来答。", ownGo: "回到这份测评", begin: "开始作答", free: "两个人都免费",
    sent: "把链接发给对方", sentBody: "这个链接只能由一个人作答，请只发给对方。对方答完后，你会收到站内提醒。", until: "链接到 {date} 前有效。", share: "发送邀请", copy: "复制链接", copied: "链接已复制",
    shareText: "想和你一起做一份小测评，18 题，约 4 分钟。你的答案我看不到，两个人都同意才会看到共同报告。", expired: "链接已经失效，或者对方退出了。可以换一个新链接再发。", renew: "换一个新链接",
    askMe: "要一起看报告吗？", askMeBody: "{name} 已经答完了。你同意以后，{name} 会看到你在每一项上大致偏哪边，看不到你选了哪个答案。", agreeGo: "同意，一起看", later: "也可以过几天再决定，对方只会看到“等对方同意”。",
    askThem: "等 {name} 同意", askThemBody: "两个人都同意后，才能看共同报告。不用催，对方可以自己决定。", withdraw: "收回我的同意", withdrawHint: "收回后两个人都看不到报告，对方不会收到通知。",
    result: "你和 {name}", you: "你", same: { HIGH: "很像", LOW: "很像", DIFF: "不一样", MIX: "差不多" }, first: "先从这一件开始", tryIt: "可以试试", give: "想让 {name} 感受到在意", take: "{name} 可以为你做的",
    none: "对方", own5: "你自己的结果", care: "最能让你感受到在意的", note: "这是心屿自己写的趣味测评，不是心理量表。结果不代表合不合适，也不说谁对谁错。",
    safe: "如果你在这段关系里感到害怕、被控制或被伤害，那不是“相处方式不同”，也不需要靠测评来解决。", safeGo: "看看能找谁帮忙", privacy: "原始答案不会给对方看。可以在隐私中心导出或清空。",
    remove: "删除这份测评", leave: "退出并删除我的回答", removeConfirm: "删除后，两个人都不能再看这份测评。要删除吗？", leaveConfirm: "退出后，你的称呼和回答会删除，两个人都看不到报告。要退出吗？", again: "再做一份",
  },
  ja: {
    title: "ふたりの関係チェック", tag: "2人で・18問・約4分", lead: "それぞれが答えて、話し方、一緒の時間、ひとりの時間、仲直り、お金について、似ているところと違うところを見つけます。最後に、一緒に試す小さなことを1つ選びます。",
    how: "進め方", steps: ["先にあなたが18問に答え、招待リンクを受け取ります。", "リンクを相手に送り、相手が自分で答えます。", "2人とも同意したら、共同レポートを見られます。"],
    relation: "ふたりの関係", relations: { PARTNER: "恋人", SPOUSE: "夫婦", FRIEND: "友だち", FAMILY: "家族" },
    start: "答えはじめる", mine: "参加したチェック", waiting: "まだ誰も答えていません",
    states: { INVITED: "相手の回答待ち", EXPIRED: "リンク切れ", MINE: "あなたの同意待ち", THEIRS: "相手の同意待ち", READY: "レポートを見られます" }, guest: "ログインすると、このチェックを見られます。",
    progress: "{i} / {n}問目", prev: "前の質問", last: "最後のステップ", lastBody: "選んだ答えを知っているのはあなただけです。相手に見えるのは、各項目でどちら寄りかだけです。",
    name: "相手に見える呼び名", nameHint: "相手がわかる名前を20文字以内で。", answers: "自分の回答を見る", submit: "送信", loginFirst: "送信にはログインが必要です。回答は残ります。", login: "ログインへ",
    agree: "相手と一緒に共同レポートを見ることに同意する", agreeHint: "今は選ばず、あとで決めても大丈夫です。同意はいつでも取り消せます。", adult: "2人とも18歳以上である必要があります。",
    invited: "{name}さんから、一緒に答えるチェックの招待です", invitedAnon: "ふたりのチェックへの招待", inviteBody: "全部で18問、約4分です。相手の期待を考えず、自分の気持ちで答えてください。答えたくなければ、そのままで大丈夫です。相手に通知は届きません。",
    own: "これはあなたが送った招待です。相手にリンクを送り、相手に答えてもらいましょう。", ownGo: "このチェックに戻る", begin: "答えはじめる", free: "2人とも無料",
    sent: "リンクを相手に送る", sentBody: "このリンクで答えられるのは1人だけです。相手だけに送ってください。相手が答えると、サイト内のお知らせが届きます。", until: "リンクは{date}まで有効です。", share: "招待を送る", copy: "リンクをコピー", copied: "リンクをコピーしました",
    shareText: "一緒に小さなチェックをしてみない？ 18問、約4分。あなたの答えは私には見えなくて、2人とも同意したときだけ共同レポートを見られるよ。", expired: "リンクの期限が切れたか、相手が退出しました。新しいリンクを送れます。", renew: "新しいリンクをつくる",
    askMe: "一緒にレポートを見ますか？", askMeBody: "{name}さんが答え終わりました。同意すると、{name}さんには、あなたが各項目でどちら寄りかが見えます。どの答えを選んだかは見えません。", agreeGo: "同意して一緒に見る", later: "数日後に決めても大丈夫です。相手には「相手の同意待ち」とだけ表示されます。",
    askThem: "{name}さんの同意待ち", askThemBody: "2人とも同意すると、共同レポートを見られます。急かさず、相手に決めてもらいましょう。", withdraw: "同意を取り消す", withdrawHint: "取り消すと2人ともレポートが見られなくなります。相手に通知は届きません。",
    result: "あなたと{name}さん", you: "あなた", same: { HIGH: "似ている", LOW: "似ている", DIFF: "違う", MIX: "近い" }, first: "まずはここから", tryIt: "試してみるなら", give: "{name}さんに大切に思う気持ちを伝えるには", take: "{name}さんがあなたにできること",
    none: "相手", own5: "あなたの結果", care: "大切にされていると感じるのは", note: "SoulAtlysがつくった楽しむためのチェックで、心理検査ではありません。相性の良し悪しや、どちらが正しいかを決めるものではありません。",
    safe: "この関係で怖い思いをしたり、支配されたり、傷つけられたりしているなら、それは「付き合い方の違い」ではありません。チェックで解決しようとしなくて大丈夫です。", safeGo: "相談できる場所を見る", privacy: "選んだ答えは相手に見えません。プライバシーセンターで書き出しや削除ができます。",
    remove: "このチェックを削除", leave: "退出して回答を削除", removeConfirm: "削除すると、2人ともこのチェックを見られなくなります。削除しますか？", leaveConfirm: "退出すると、あなたの呼び名と回答が削除され、2人ともレポートを見られなくなります。退出しますか？", again: "もう1つつくる",
  },
  en: {
    title: "Two of Us", tag: "For two · 18 questions · about 4 min", lead: "You each answer on your own, then see where you are alike and where you differ in talking, time together, space, making up, and money. Then pick one small thing to try together.",
    how: "How it works", steps: ["You answer 18 questions and get an invite link.", "Send it to the other person, who answers on their own.", "When you both agree, you can see the shared report."],
    relation: "You two are", relations: { PARTNER: "Partners", SPOUSE: "Married", FRIEND: "Friends", FAMILY: "Family" },
    start: "Start", mine: "The ones I'm in", waiting: "No one has answered yet",
    states: { INVITED: "Waiting for answers", EXPIRED: "Link expired", MINE: "Needs your OK", THEIRS: "Waiting for their OK", READY: "Report ready" }, guest: "Sign in to see this.",
    progress: "Question {i} of {n}", prev: "Previous", last: "Last step", lastBody: "Only you know which answers you chose. The other person only sees which way you lean on each topic.",
    name: "The name they will see", nameHint: "Something they'll recognise, up to 20 characters.", answers: "See my answers", submit: "Submit", loginFirst: "Sign in to submit. Your answers will be kept.", login: "Sign in",
    agree: "I agree to see the shared report together", agreeHint: "You can leave this for now and decide later. You can also take it back at any time.", adult: "You both need to be 18 or over.",
    invited: "{name} would like to do this with you", invitedAnon: "An invitation for two", inviteBody: "18 questions, about 4 minutes. Answer for yourself. No need to guess what they hope to see. If you'd rather not, that's fine, and they won't be told.",
    own: "You sent this invitation. Send the link to the other person so they can answer.", ownGo: "Back to it", begin: "Start", free: "Free for both of you",
    sent: "Send the link", sentBody: "Only one person can answer with this link, so send it only to them. We'll notify you here when they finish.", until: "The link works until {date}.", share: "Send invitation", copy: "Copy link", copied: "Link copied",
    shareText: "Want to do a small questionnaire with me? 18 questions, about 4 minutes. I can't see your answers, and we only see the shared report if we both agree.", expired: "The link has expired, or the other person has left. You can make a new one.", renew: "Make a new link",
    askMe: "See the report together?", askMeBody: "{name} has finished. If you agree, {name} will see which way you lean on each topic, but not which answers you chose.", agreeGo: "Agree and see it", later: "You can decide in a few days. They will only see “Waiting for their OK”.",
    askThem: "Waiting for {name}", askThemBody: "You can see the shared report once you both agree. No need to push. It's their choice.", withdraw: "Take back my agreement", withdrawHint: "Neither of you will see the report. They won't be notified.",
    result: "You and {name}", you: "You", same: { HIGH: "Alike", LOW: "Alike", DIFF: "Different", MIX: "Close" }, first: "Start with this one", tryIt: "Something to try", give: "To help {name} feel cared for", take: "What {name} could do for you",
    none: "The other person", own5: "Your own result", care: "What makes you feel cared for", note: "SoulAtlys wrote this for fun. It isn't a psychological test. It doesn't say whether you're a good match or who is right.",
    safe: "If you feel afraid, controlled, or hurt in this relationship, that isn't a “difference in style”, and a questionnaire isn't the way to solve it.", safeGo: "See who can help", privacy: "They never see your answers. You can export or clear them in the privacy centre.",
    remove: "Delete this", leave: "Leave and delete my answers", removeConfirm: "Neither of you will be able to see this again. Delete it?", leaveConfirm: "Your name and answers will be deleted, and neither of you will see the report. Leave?", again: "Make another",
  },
  ko: {
    title: "두 사람 관계 테스트", tag: "둘이서 · 18문항 · 약 4분", lead: "각자 답한 뒤 말하는 방식, 함께하는 시간, 혼자만의 시간, 화해, 돈에서 어디가 닮고 어디가 다른지 살펴봐요. 그리고 함께 해 볼 작은 일을 하나 골라요.",
    how: "진행 방법", steps: ["내가 먼저 18문항에 답하고 초대 링크를 받아요.", "링크를 상대에게 보내면 상대가 직접 답해요.", "두 사람 모두 동의하면 함께 보는 리포트가 열려요."],
    relation: "두 사람은", relations: { PARTNER: "연인", SPOUSE: "부부", FRIEND: "친구", FAMILY: "가족" },
    start: "시작하기", mine: "내가 참여한 테스트", waiting: "아직 답한 사람이 없어요",
    states: { INVITED: "상대의 답을 기다리는 중", EXPIRED: "링크 만료", MINE: "내 동의가 필요해요", THEIRS: "상대의 동의를 기다리는 중", READY: "리포트를 볼 수 있어요" }, guest: "로그인하면 이 테스트를 볼 수 있어요.",
    progress: "{i} / {n}번째", prev: "이전 문항", last: "마지막 단계", lastBody: "어떤 답을 골랐는지는 나만 알아요. 상대에게는 항목마다 어느 쪽에 가까운지만 보여요.",
    name: "상대에게 보일 이름", nameHint: "상대가 알아볼 이름을 20자 안으로 적어 주세요.", answers: "내 답 보기", submit: "제출", loginFirst: "로그인해야 제출할 수 있어요. 답은 남아 있어요.", login: "로그인하러 가기",
    agree: "상대와 함께 리포트를 보는 데 동의해요", agreeHint: "지금 고르지 않고 나중에 정해도 돼요. 동의는 언제든 거둘 수 있어요.", adult: "두 사람 모두 만 18세 이상이어야 해요.",
    invited: "{name}님이 함께 테스트를 해 보자고 해요", invitedAnon: "두 사람 테스트 초대", inviteBody: "모두 18문항, 약 4분이에요. 상대가 바라는 답을 짐작하지 말고 내 마음대로 답하세요. 하고 싶지 않아도 괜찮아요. 상대에게 알리지 않아요.",
    own: "내가 보낸 초대예요. 상대에게 링크를 보내 답하게 해 주세요.", ownGo: "이 테스트로 돌아가기", begin: "시작하기", free: "두 사람 모두 무료",
    sent: "상대에게 링크 보내기", sentBody: "이 링크로는 한 사람만 답할 수 있으니 상대에게만 보내 주세요. 상대가 답을 마치면 사이트 알림이 와요.", until: "링크는 {date}까지 쓸 수 있어요.", share: "초대 보내기", copy: "링크 복사", copied: "링크를 복사했어요",
    shareText: "나랑 작은 테스트 하나 해 볼래? 18문항, 약 4분이야. 네 답은 나한테 안 보이고, 둘 다 동의해야 함께 보는 리포트가 열려.", expired: "링크가 만료됐거나 상대가 나갔어요. 새 링크를 만들어 보낼 수 있어요.", renew: "새 링크 만들기",
    askMe: "함께 리포트를 볼까요?", askMeBody: "{name}님이 답을 마쳤어요. 동의하면 {name}님에게 내가 항목마다 어느 쪽에 가까운지 보여요. 어떤 답을 골랐는지는 보이지 않아요.", agreeGo: "동의하고 함께 보기", later: "며칠 뒤에 정해도 돼요. 상대에게는 ‘상대의 동의를 기다리는 중’이라고만 보여요.",
    askThem: "{name}님의 동의를 기다리고 있어요", askThemBody: "두 사람 모두 동의하면 리포트를 볼 수 있어요. 재촉하지 말고 상대가 정하게 해 주세요.", withdraw: "내 동의 거두기", withdrawHint: "거두면 두 사람 모두 리포트를 볼 수 없어요. 상대에게 알리지 않아요.",
    result: "나와 {name}님", you: "나", same: { HIGH: "닮았어요", LOW: "닮았어요", DIFF: "달라요", MIX: "비슷해요" }, first: "먼저 이것부터", tryIt: "해 볼 만한 일", give: "{name}님이 아낌받는다고 느끼게 하려면", take: "{name}님이 나에게 해 줄 수 있는 일",
    none: "상대", own5: "나의 결과", care: "내가 아낌받는다고 느낄 때", note: "SoulAtlys가 재미로 만든 테스트이며 심리 검사가 아니에요. 잘 맞는지, 누가 옳은지를 정하지 않아요.",
    safe: "이 관계에서 두렵거나 통제받거나 상처받고 있다면, 그건 ‘방식의 차이’가 아니에요. 테스트로 풀려고 하지 않아도 돼요.", safeGo: "도움받을 곳 보기", privacy: "고른 답은 상대에게 보이지 않아요. 개인정보 센터에서 내보내거나 지울 수 있어요.",
    remove: "이 테스트 삭제", leave: "나가고 내 답 삭제", removeConfirm: "삭제하면 두 사람 모두 이 테스트를 볼 수 없어요. 삭제할까요?", leaveConfirm: "나가면 내 이름과 답이 지워지고 두 사람 모두 리포트를 볼 수 없어요. 나갈까요?", again: "하나 더 하기",
  },
};
