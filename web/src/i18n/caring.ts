import type { Locale } from "./config";
import type { Care, TopicCode } from "@/lib/talk";

/** 社区的求助状态、后续更新、安全关切、今日心情、每日话题和运营指标的界面文字 */
type Copy = {
  /** 社区首页的两个按钮和关注入口 */
  speak: string;
  accompany: string;
  following: string;
  care: {
    status: Record<Care, string>;
    /** 作者自己改状态 */
    now: string;
    hint: string;
    set: Record<"MORE" | "HELPED" | "PAUSED" | "OPEN", string>;
    paused: string;
    helpful: string;
    /** 回应太短，照常发出但不算接住 */
    brief: string;
    companion: string;
    support: string;
  };
  later: {
    title: string;
    ask: string;
    hint: string;
    placeholder: string;
    send: string;
    sent: string;
    nudge: string;
    tile: string;
  };
  safety: {
    entry: string;
    title: string;
    limit: string;
    tell: string;
    placeholder: string;
    submit: string;
    done: string;
    fromReport: string;
  };
  feeling: {
    title: string;
    ask: string;
    saved: string;
    guest: string;
    placeholder: string;
    save: string;
    noted: string;
    share: string;
    same: string;
    calendar: string;
    filter: string;
  };
  topic: {
    title: string;
    today: string;
    answer: string;
    read: string;
    hint: string;
    others: string;
    empty: string;
    placeholder: string;
    questions: Record<TopicCode, string>;
  };
  ops: {
    reported: string;
    note: string;
    keep: string;
    keepHint: string;
    stats: string;
    statsHint: string;
    goal: string;
    none: string;
    within: string;
    median: string;
    helped: string;
    returned: string;
    danger: string;
    open: string;
    waiting: string;
    counts: string;
    hours: string;
    minutes: string;
    companions: string;
    pending: string;
    active: string;
    stopped: string;
    free: string;
    approve: string;
    giveBack: string;
    stop: string;
    restore: string;
    reasons: Record<"INTRO" | "TOPICS" | "CONDUCT", string>;
    certified: string;
    certifiedHint: string;
    allow: string;
    on: string;
    off: string;
    qualified: string;
    expired: string;
    bookable: string;
    notBookable: string;
  };
};

export const caring: Record<Locale, Copy> = {
  "zh-Hans": {
    speak: "我想说说",
    accompany: "我想陪伴别人",
    following: "关注的人",
    care: {
      status: { WAITING: "等待回应", ANSWERED: "已有回应", MORE: "仍想听听", HELPED: "已得到帮助", PAUSED: "暂停回应" },
      now: "现在怎么样？",
      hint: "只有你能改，看到帖子的人会看到这个状态。",
      set: { MORE: "仍想听听", HELPED: "已得到帮助", PAUSED: "先暂停回应", OPEN: "恢复回应" },
      paused: "作者想先静一静，暂时不收新的回应",
      helpful: "{n} 条有帮助",
      brief: "已发出。这条回应很短，帖子还会留在「等你回应」里。愿意的话再多写一句，对方会更清楚你听到了什么。",
      companion: "有一位陪伴者正在给你写回应。",
      support: "如果此刻很难受，不用一个人撑着，下面的求助资源现在就可以联系。",
    },
    later: {
      title: "后来",
      ask: "后来怎么样了？",
      hint: "写一两句就好。会告诉认真回应过你的人，也可以顺便说声谢谢。",
      placeholder: "例如：昨天终于开口了，比想象中顺利。",
      send: "发布后续",
      sent: "后续正在审核，通过后公开。",
      nudge: "后来怎么样了？写一句",
      tile: "有后续",
    },
    safety: {
      entry: "我担心 TA 的安全",
      title: "担心 TA 的安全",
      limit: "SoulAtlys 不能提供即时的紧急救援。如果 TA 现在就可能有生命危险，请先拨打 119 或 110。",
      tell: "你也可以告诉我们，会提醒值班的人优先查看。TA 不会知道是谁说的。",
      placeholder: "是什么让你担心？（可以不写）",
      submit: "告诉值班的人",
      done: "已提醒值班的人，编号 {caseNo}。谢谢你留意到 TA。",
      fromReport: "是担心对方的安全？",
    },
    feeling: {
      title: "今日心情",
      ask: "今天过得怎么样？",
      saved: "已记下，只有你自己能看到。",
      guest: "登录后可以记下来，只有你自己能看到。",
      placeholder: "想写的话，留一句给自己",
      save: "保存",
      noted: "已保存",
      share: "匿名说给大家听",
      same: "看看同样心情的人",
      calendar: "情绪日历",
      filter: "按心情看",
    },
    topic: {
      title: "每日话题",
      today: "今天的话题",
      answer: "匿名回答",
      read: "看看大家怎么说",
      hint: "每天换一个话题，过了当天也可以回答。",
      others: "其他话题",
      empty: "还没有人回答，你可以先说。",
      placeholder: "想到什么就写什么，一两句也可以。",
      questions: {
        TIRED: "最近有什么事情让你感到疲惫？",
        NEED: "一段感情中，你最需要的是什么？",
        FRIENDS: "成年以后，你还有真正的朋友吗？",
        ABROAD: "独自在国外生活，最难的是什么？",
        THANKS: "这周有什么值得感谢自己的事？",
        CHOICE: "如果可以重新选择，你会改变什么？",
        NEXT_WEEK: "下周想为自己做一件什么事？",
        SMALL_JOY: "今天有什么小事，让你松了一口气？",
        UNSAID: "有没有一句话，一直没能对那个人说？",
        REPLY: "对方迟迟不回消息，你会多想吗？",
        HOMESICK: "什么时候会突然想家？",
        COMFORT: "难过的时候，什么最能安慰到你？",
        BREAKUP: "一段结束了的关系，让你明白了什么？",
        REST: "怎样才算好好休息过了？",
        BOUNDARY: "最近一次开口拒绝，是因为什么事？",
        LOVED: "什么时候会觉得自己被人放在心上？",
        ALONE: "什么时候，一个人也不觉得孤单？",
        CULTURE: "到了新的地方，什么事最让你意外？",
        BETTER: "有什么事，你比以前做得好一点了？",
        LETTER: "想对一年前的自己说什么？",
        HABIT: "有什么小习惯，让你的一天好过一些？",
        STRESS: "压力大的时候，身体哪里先有反应？",
        FIGHT: "吵架以后，你希望对方先做什么？",
        KINDNESS: "陌生人为你做过的哪件事，你一直记得？",
        WORDS: "有没有一句外语，听到就觉得安心？",
        LET_GO: "这周有什么事，可以先放一放？",
        CRUSH: "喜欢一个人的时候，你会变成什么样？",
        LOOK_FORWARD: "接下来一个月，有什么让你期待的事？",
      },
    },
    ops: {
      reported: "有人担心安全",
      note: "举报人补充：{note}",
      keep: "成立，保留内容",
      keepHint: "担心安全的举报已同时提醒值班客服。内容本身没有违规时，选「成立，保留内容」。",
      stats: "社区指标（最近 {n} 天）",
      statsHint: "看求助的人有没有被接住，不看谁发得多。太短的回应不计入有效回应。",
      goal: "目标 {goal}",
      none: "还没有数据",
      within: "24 小时有效回应率",
      median: "首次有效回应中位数",
      helped: "获得帮助确认率",
      returned: "发帖用户 7 日留存",
      danger: "危险举报进入优先队列",
      open: "还有 {n} 条危机提醒没处理",
      waiting: "正在等回应",
      counts: "共鸣 {reactions} · 有效回应 {replies} · 有帮助 {helpful}",
      hours: "{n} 小时",
      minutes: "{n} 分钟",
      companions: "暖心陪伴者",
      pending: "待审核",
      active: "陪伴中",
      stopped: "已停用",
      free: "现在有空",
      approve: "通过",
      giveBack: "退回",
      stop: "停用",
      restore: "恢复",
      reasons: { INTRO: "自我介绍需要补充", TOPICS: "请重新选择语言或话题", CONDUCT: "不符合陪伴者守则" },
      certified: "咨询师的社区答疑",
      certifiedHint: "社区答疑只看资质和这个开关，和能不能接预约无关。",
      allow: "同时开放社区答疑",
      on: "开放答疑",
      off: "关闭答疑",
      qualified: "资质有效",
      expired: "资质已过期",
      bookable: "可预约",
      notBookable: "暂不可预约",
    },
  },
  ja: {
    speak: "話したい",
    accompany: "誰かの話を聞きたい",
    following: "フォロー中",
    care: {
      status: { WAITING: "返信待ち", ANSWERED: "返信あり", MORE: "もう少し聞きたい", HELPED: "助けになった", PAUSED: "返信を休止中" },
      now: "いまはどうですか？",
      hint: "変えられるのはあなただけです。投稿を見た人にもこの状態が表示されます。",
      set: { MORE: "もう少し聞きたい", HELPED: "助けになった", PAUSED: "返信をいったん止める", OPEN: "返信を再開する" },
      paused: "投稿した人が少し休みたいため、いまは返信を受け付けていません",
      helpful: "{n}件が役に立った",
      brief: "送信しました。とても短い返信なので、投稿は「返信待ち」に残ります。よければもう一言添えると、受け止めたことがより伝わります。",
      companion: "寄り添いメンバーがいま返信を書いています。",
      support: "いまとてもつらいときは、ひとりで抱えなくて大丈夫です。下の相談窓口にすぐ連絡できます。",
    },
    later: {
      title: "その後",
      ask: "その後、どうなりましたか？",
      hint: "一言でかまいません。返信をくれた人に知らせます。お礼を添えてもいいですね。",
      placeholder: "例：昨日やっと話せました。思ったよりうまくいきました。",
      send: "その後を投稿",
      sent: "その後の投稿は審査中です。承認後に公開されます。",
      nudge: "その後、どうなりましたか？",
      tile: "その後あり",
    },
    safety: {
      entry: "この人の安全が心配",
      title: "この人の安全が心配なとき",
      limit: "SoulAtlys は緊急の救助を行えません。いま命の危険があるかもしれないときは、先に 119 か 110 に電話してください。",
      tell: "私たちに知らせることもできます。当番の担当者が優先して確認します。誰が知らせたかは本人に伝わりません。",
      placeholder: "心配に思ったこと（書かなくてもかまいません）",
      submit: "当番の担当者に知らせる",
      done: "当番の担当者に知らせました。受付番号は {caseNo} です。気づいてくれてありがとうございます。",
      fromReport: "相手の安全が心配ですか？",
    },
    feeling: {
      title: "今日の気分",
      ask: "今日はどんな一日でしたか？",
      saved: "記録しました。見られるのはあなただけです。",
      guest: "ログインすると記録できます。見られるのはあなただけです。",
      placeholder: "よければ、自分に一言",
      save: "保存",
      noted: "保存しました",
      share: "匿名で話してみる",
      same: "同じ気分の人を見る",
      calendar: "気分カレンダー",
      filter: "気分で見る",
    },
    topic: {
      title: "毎日のテーマ",
      today: "今日のテーマ",
      answer: "匿名で答える",
      read: "みんなの答えを見る",
      hint: "テーマは毎日変わります。過ぎた日のテーマにも答えられます。",
      others: "ほかのテーマ",
      empty: "まだ答えがありません。最初に話してみませんか。",
      placeholder: "思いついたことを、一言でもどうぞ。",
      questions: {
        TIRED: "最近、疲れたと感じたのはどんなことですか？",
        NEED: "恋愛で、いちばん必要だと思うものは何ですか？",
        FRIENDS: "大人になってから、本当の友だちはいますか？",
        ABROAD: "海外でのひとり暮らしで、いちばん大変なことは何ですか？",
        THANKS: "今週、自分に「ありがとう」と言いたいことは何ですか？",
        CHOICE: "もう一度選べるなら、何を変えますか？",
        NEXT_WEEK: "来週、自分のために何をひとつしたいですか？",
        SMALL_JOY: "今日、ほっとした小さな出来事はありましたか？",
        UNSAID: "あの人に、ずっと言えずにいる一言はありますか？",
        REPLY: "返信が来ないと、つい考えすぎてしまいますか？",
        HOMESICK: "ふと、ふるさとが恋しくなるのはどんなときですか？",
        COMFORT: "つらいとき、いちばん慰めになるものは何ですか？",
        BREAKUP: "終わった関係から、学んだことはありますか？",
        REST: "「ちゃんと休めた」と思えるのは、何をしたときですか？",
        BOUNDARY: "最近、思いきって断ったのはどんなことですか？",
        LOVED: "「大切にされている」と感じるのはどんなときですか？",
        ALONE: "ひとりでもさみしくないのは、どんなときですか？",
        CULTURE: "新しい土地に来て、いちばん意外だったことは何ですか？",
        BETTER: "前より少しできるようになったことは何ですか？",
        LETTER: "1年前の自分に、何と声をかけたいですか？",
        HABIT: "一日を少し楽にしてくれる、小さな習慣はありますか？",
        STRESS: "ストレスがたまると、体のどこに先に出ますか？",
        FIGHT: "けんかのあと、相手にまずしてほしいことは何ですか？",
        KINDNESS: "知らない人にしてもらったことで、ずっと覚えていることはありますか？",
        WORDS: "聞くとほっとする、外国語のひとことはありますか？",
        LET_GO: "今週、いったん手放してもいいことは何ですか？",
        CRUSH: "人を好きになると、自分はどう変わりますか？",
        LOOK_FORWARD: "これからの1か月で、楽しみなことは何ですか？",
      },
    },
    ops: {
      reported: "安全を心配する声あり",
      note: "知らせた人の補足：{note}",
      keep: "認めるが公開のまま",
      keepHint: "安全を心配する通報は、当番のサポート担当にも同時に知らせています。内容に違反がないときは「認めるが公開のまま」を選んでください。",
      stats: "コミュニティの指標（直近{n}日）",
      statsHint: "助けを求めた人に返信が届いたかを見ます。投稿の多さは見ません。短すぎる返信は有効な返信に数えません。",
      goal: "目標 {goal}",
      none: "まだデータがありません",
      within: "24時間以内の有効返信率",
      median: "最初の有効返信までの中央値",
      helped: "助けになったと確認できた割合",
      returned: "投稿者の7日継続率",
      danger: "危険の通報が優先対応に入った割合",
      open: "未対応の危機のお知らせが {n} 件あります",
      waiting: "返信を待っている投稿",
      counts: "共感 {reactions} · 有効な返信 {replies} · 役に立った {helpful}",
      hours: "{n}時間",
      minutes: "{n}分",
      companions: "寄り添いメンバー",
      pending: "審査待ち",
      active: "活動中",
      stopped: "停止中",
      free: "いま対応できる",
      approve: "承認",
      giveBack: "差し戻す",
      stop: "停止する",
      restore: "再開する",
      reasons: { INTRO: "自己紹介の補足が必要", TOPICS: "言語か話題の選び直しが必要", CONDUCT: "メンバーの約束に合わない" },
      certified: "カウンセラーのコミュニティ回答",
      certifiedHint: "コミュニティでの回答は、資格とこの設定だけで決まります。予約の受付とは関係ありません。",
      allow: "コミュニティでの回答も認める",
      on: "回答を認める",
      off: "回答を止める",
      qualified: "資格は有効",
      expired: "資格の期限切れ",
      bookable: "予約可",
      notBookable: "予約は受付前",
    },
  },
  en: {
    speak: "I want to talk",
    accompany: "Support someone",
    following: "Following",
    care: {
      status: { WAITING: "Waiting for a reply", ANSWERED: "Has replies", MORE: "Would like to hear more", HELPED: "Got the help they needed", PAUSED: "Replies paused" },
      now: "How are things now?",
      hint: "Only you can change this. Anyone who sees the post sees this status.",
      set: { MORE: "I'd like to hear more", HELPED: "I got the help I needed", PAUSED: "Pause replies for now", OPEN: "Open replies again" },
      paused: "The author needs some quiet and isn't taking new replies right now",
      helpful: "{n} helped",
      brief: "Sent. It's a very short reply, so the post stays under “Needs a reply”. If you can, add one more line so they know what you heard.",
      companion: "A companion is writing you a reply right now.",
      support: "If this moment is hard, you don't have to carry it alone. You can contact the resources below right now.",
    },
    later: {
      title: "Later on",
      ask: "How did it turn out?",
      hint: "A line or two is enough. People who wrote you a real reply will be told, so you can thank them here too.",
      placeholder: "For example: I finally said it yesterday. It went better than I expected.",
      send: "Post update",
      sent: "Your update is under review. It goes public once approved.",
      nudge: "How did it turn out?",
      tile: "Updated",
    },
    safety: {
      entry: "I'm worried about their safety",
      title: "Worried about their safety",
      limit: "SoulAtlys can't provide emergency rescue. If their life may be in danger right now, call 119 or 110 first.",
      tell: "You can also tell us, and the person on duty will look at it first. They won't be told who said so.",
      placeholder: "What worried you? (optional)",
      submit: "Tell the person on duty",
      done: "The person on duty has been alerted. Case number {caseNo}. Thank you for noticing.",
      fromReport: "Worried about their safety instead?",
    },
    feeling: {
      title: "Today's mood",
      ask: "How has today been?",
      saved: "Saved. Only you can see it.",
      guest: "Log in to save it. Only you will see it.",
      placeholder: "A line for yourself, if you like",
      save: "Save",
      noted: "Saved",
      share: "Share it anonymously",
      same: "See others who feel this way",
      calendar: "Mood calendar",
      filter: "Browse by mood",
    },
    topic: {
      title: "Daily topic",
      today: "Today's topic",
      answer: "Answer anonymously",
      read: "Read the answers",
      hint: "There's a new topic each day. You can still answer earlier ones.",
      others: "Other topics",
      empty: "No answers yet. You could go first.",
      placeholder: "Whatever comes to mind. A line or two is fine.",
      questions: {
        TIRED: "What has been wearing you out lately?",
        NEED: "What do you need most in a relationship?",
        FRIENDS: "As an adult, do you still have real friends?",
        ABROAD: "What's the hardest part of living abroad on your own?",
        THANKS: "What can you thank yourself for this week?",
        CHOICE: "If you could choose again, what would you change?",
        NEXT_WEEK: "What's one thing you'd like to do for yourself next week?",
        SMALL_JOY: "What small thing let you breathe a little easier today?",
        UNSAID: "Is there something you've never managed to say to someone?",
        REPLY: "Do you start overthinking when someone doesn't text back?",
        HOMESICK: "When does homesickness catch you off guard?",
        COMFORT: "What comforts you most when you're feeling down?",
        BREAKUP: "What did a relationship that ended teach you?",
        REST: "What makes you feel properly rested?",
        BOUNDARY: "What's the last thing you said no to?",
        LOVED: "When do you feel cared for?",
        ALONE: "When do you feel fine being on your own?",
        CULTURE: "What surprised you most after moving somewhere new?",
        BETTER: "What are you a little better at than you used to be?",
        LETTER: "What would you tell yourself from a year ago?",
        HABIT: "What small habit makes your day easier?",
        STRESS: "Where does stress show up in your body first?",
        FIGHT: "After an argument, what do you hope the other person does first?",
        KINDNESS: "What's something a stranger did for you that you still remember?",
        WORDS: "Is there a phrase in another language that puts you at ease?",
        LET_GO: "What can you set down for now this week?",
        CRUSH: "How do you change when you like someone?",
        LOOK_FORWARD: "What are you looking forward to in the next month?",
      },
    },
    ops: {
      reported: "Someone is worried about safety",
      note: "Note from the reporter: {note}",
      keep: "Uphold, keep content",
      keepHint: "Safety reports have already alerted support on duty. If the content itself breaks no rule, choose “Uphold, keep content”.",
      stats: "Community numbers (last {n} days)",
      statsHint: "These show whether people asking for help were answered, not who posts most. Very short replies don't count as real replies.",
      goal: "Goal {goal}",
      none: "No data yet",
      within: "Real reply within 24 h",
      median: "Median time to first real reply",
      helped: "Confirmed they got help",
      returned: "Posters back within 7 days",
      danger: "Danger reports sent to the priority queue",
      open: "{n} crisis alerts still open",
      waiting: "Waiting for a reply",
      counts: "Reactions {reactions} · Real replies {replies} · Helpful {helpful}",
      hours: "{n} h",
      minutes: "{n} min",
      companions: "Companions",
      pending: "To review",
      active: "Active",
      stopped: "Stopped",
      free: "Free now",
      approve: "Approve",
      giveBack: "Send back",
      stop: "Stop",
      restore: "Restore",
      reasons: { INTRO: "Introduction needs more detail", TOPICS: "Languages or topics need another look", CONDUCT: "Doesn't fit the companion guidelines" },
      certified: "Counselor replies in the community",
      certifiedHint: "This depends only on credentials and this switch, not on whether they take bookings.",
      allow: "Also allow certified community replies",
      on: "Allow replies",
      off: "Turn replies off",
      qualified: "Credentials valid",
      expired: "Credentials expired",
      bookable: "Taking bookings",
      notBookable: "Not taking bookings",
    },
  },
  ko: {
    speak: "이야기하고 싶어요",
    accompany: "곁에 있어 주고 싶어요",
    following: "팔로우한 사람",
    care: {
      status: { WAITING: "답글을 기다려요", ANSWERED: "답글이 있어요", MORE: "더 듣고 싶어요", HELPED: "도움을 받았어요", PAUSED: "답글 쉬는 중" },
      now: "지금은 어떤가요?",
      hint: "나만 바꿀 수 있고, 글을 보는 사람에게 이 상태가 보여요.",
      set: { MORE: "더 듣고 싶어요", HELPED: "도움을 받았어요", PAUSED: "답글 잠시 멈추기", OPEN: "답글 다시 받기" },
      paused: "글쓴이가 잠시 쉬고 싶어 해서 지금은 새 답글을 받지 않아요",
      helpful: "{n}개가 도움이 됐어요",
      brief: "보냈어요. 아주 짧은 답글이라 이 글은 ‘답을 기다려요’에 남아 있어요. 괜찮다면 한마디만 더 적어 주세요. 이야기를 들었다는 게 더 잘 전해져요.",
      companion: "동행자 한 분이 지금 답글을 쓰고 있어요.",
      support: "지금 많이 힘들다면 혼자 견디지 않아도 돼요. 아래 도움 받을 곳에 바로 연락할 수 있어요.",
    },
    later: {
      title: "그 후",
      ask: "그 후 어떻게 됐나요?",
      hint: "한두 마디면 충분해요. 정성껏 답해 준 사람에게 알려 드려요. 고맙다는 말을 함께 남겨도 좋아요.",
      placeholder: "예: 어제 드디어 말했어요. 생각보다 괜찮았어요.",
      send: "그 후 이야기 올리기",
      sent: "그 후 이야기를 검토 중이에요. 승인되면 공개돼요.",
      nudge: "그 후 어떻게 됐나요?",
      tile: "그 후 이야기",
    },
    safety: {
      entry: "이 사람의 안전이 걱정돼요",
      title: "이 사람의 안전이 걱정될 때",
      limit: "SoulAtlys는 긴급 구조를 할 수 없어요. 지금 생명이 위험할 수 있다면 먼저 119나 110에 전화해 주세요.",
      tell: "저희에게 알려 주셔도 돼요. 당번 담당자가 먼저 확인해요. 누가 알렸는지는 전하지 않아요.",
      placeholder: "무엇이 걱정됐나요? (안 적어도 돼요)",
      submit: "당번 담당자에게 알리기",
      done: "당번 담당자에게 알렸어요. 접수 번호는 {caseNo}예요. 알아봐 줘서 고마워요.",
      fromReport: "상대의 안전이 걱정되나요?",
    },
    feeling: {
      title: "오늘의 기분",
      ask: "오늘 하루 어땠나요?",
      saved: "기록했어요. 나만 볼 수 있어요.",
      guest: "로그인하면 기록할 수 있어요. 나만 볼 수 있어요.",
      placeholder: "원한다면 나에게 한마디",
      save: "저장",
      noted: "저장했어요",
      share: "익명으로 이야기하기",
      same: "같은 기분인 사람 보기",
      calendar: "기분 달력",
      filter: "기분별로 보기",
    },
    topic: {
      title: "매일의 주제",
      today: "오늘의 주제",
      answer: "익명으로 답하기",
      read: "다른 사람의 답 보기",
      hint: "주제는 매일 바뀌고, 지난 주제에도 답할 수 있어요.",
      others: "다른 주제",
      empty: "아직 답이 없어요. 먼저 이야기해 볼래요?",
      placeholder: "떠오르는 대로, 한두 마디도 좋아요.",
      questions: {
        TIRED: "요즘 무엇 때문에 지쳤나요?",
        NEED: "연애에서 가장 필요한 건 무엇인가요?",
        FRIENDS: "어른이 된 뒤에도 진짜 친구가 있나요?",
        ABROAD: "해외에서 혼자 살 때 가장 힘든 건 무엇인가요?",
        THANKS: "이번 주, 나에게 고마운 일은 무엇인가요?",
        CHOICE: "다시 선택할 수 있다면 무엇을 바꾸고 싶나요?",
        NEXT_WEEK: "다음 주에 나를 위해 하고 싶은 일 하나는 무엇인가요?",
        SMALL_JOY: "오늘 마음이 조금 놓였던 작은 일이 있었나요?",
        UNSAID: "그 사람에게 아직 하지 못한 말이 있나요?",
        REPLY: "답장이 없으면 생각이 많아지나요?",
        HOMESICK: "문득 고향이 그리워지는 건 언제인가요?",
        COMFORT: "힘들 때 무엇이 가장 위로가 되나요?",
        BREAKUP: "끝난 관계에서 배운 것이 있나요?",
        REST: "무엇을 하면 제대로 쉬었다고 느끼나요?",
        BOUNDARY: "최근에 용기 내서 거절한 일은 무엇인가요?",
        LOVED: "누군가에게 소중한 사람이라고 느끼는 건 언제인가요?",
        ALONE: "혼자여도 외롭지 않은 순간은 언제인가요?",
        CULTURE: "새로운 곳에 와서 가장 뜻밖이었던 건 무엇인가요?",
        BETTER: "예전보다 조금 나아진 점은 무엇인가요?",
        LETTER: "1년 전의 나에게 무슨 말을 해 주고 싶나요?",
        HABIT: "하루를 조금 편하게 해 주는 작은 습관이 있나요?",
        STRESS: "스트레스를 받으면 몸 어디에 먼저 나타나나요?",
        FIGHT: "다툰 뒤에 상대가 먼저 해 주었으면 하는 건 무엇인가요?",
        KINDNESS: "낯선 사람이 해 준 일 중 지금도 기억나는 게 있나요?",
        WORDS: "들으면 마음이 놓이는 외국어 한마디가 있나요?",
        LET_GO: "이번 주에 잠시 내려놓아도 되는 일은 무엇인가요?",
        CRUSH: "누군가를 좋아하면 나는 어떻게 달라지나요?",
        LOOK_FORWARD: "앞으로 한 달 동안 기대되는 일은 무엇인가요?",
      },
    },
    ops: {
      reported: "안전을 걱정하는 신고",
      note: "신고한 사람의 설명: {note}",
      keep: "인정, 글은 그대로",
      keepHint: "안전을 걱정하는 신고는 당번 고객지원에도 바로 알렸어요. 글에 위반이 없으면 ‘인정, 글은 그대로’를 골라 주세요.",
      stats: "커뮤니티 지표 (최근 {n}일)",
      statsHint: "도움을 구한 사람이 답을 받았는지를 봐요. 글을 많이 쓴 사람은 보지 않아요. 너무 짧은 답글은 유효한 답글에 넣지 않아요.",
      goal: "목표 {goal}",
      none: "아직 데이터가 없어요",
      within: "24시간 안의 유효 답글 비율",
      median: "첫 유효 답글까지의 중앙값",
      helped: "도움을 받았다고 확인한 비율",
      returned: "글쓴이의 7일 재방문",
      danger: "위험 신고가 우선 처리로 간 비율",
      open: "처리하지 않은 위기 알림이 {n}건 있어요",
      waiting: "답글을 기다리는 글",
      counts: "공감 {reactions} · 유효 답글 {replies} · 도움 됨 {helpful}",
      hours: "{n}시간",
      minutes: "{n}분",
      companions: "마음 동행자",
      pending: "검토 대기",
      active: "활동 중",
      stopped: "중지됨",
      free: "지금 가능",
      approve: "승인",
      giveBack: "돌려보내기",
      stop: "중지",
      restore: "다시 시작",
      reasons: { INTRO: "자기소개 보완 필요", TOPICS: "언어나 주제를 다시 골라야 함", CONDUCT: "동행자 약속에 맞지 않음" },
      certified: "상담사의 커뮤니티 답변",
      certifiedHint: "커뮤니티 답변은 자격과 이 설정만으로 정해지고, 예약을 받는지와는 상관없어요.",
      allow: "커뮤니티 답변도 허용",
      on: "답변 허용",
      off: "답변 끄기",
      qualified: "자격 유효",
      expired: "자격 만료",
      bookable: "예약 가능",
      notBookable: "예약 불가",
    },
  },
};
