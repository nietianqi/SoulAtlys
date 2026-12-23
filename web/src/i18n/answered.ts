import type { Locale } from "./config";

type Want = "LISTEN" | "ADVICE" | "SIMILAR";

/** 有人接住（回应的开头、第一条回应的邮件、等你回应的说明、社区危机提醒）的界面文字 */
type Copy = {
  /** 等你回应的排序说明 */
  order: string;
  /** 作者想要什么，写给准备回应的人 */
  hint: Record<Want, string>;
  start: string;
  /** 几句开头，都没说完，要自己接着写 */
  openers: Record<Want, string[]>;
  goOn: string;
  mail: string;
  mailHint: string;
  /** 刚发出的回应命中风险词 */
  worried: string;
  hide: string;
  ops: {
    alerts: string;
    hint: string;
    kinds: { POST: string; COMMENT: string };
    results: { CONTACTED: string; REPLIED: string; NO_DANGER: string };
    deleted: string;
    closed: string;
    open: string;
    waiting: string;
    hours: string;
  };
};

export const answered: Record<Locale, Copy> = {
  "zh-Hans": {
    order: "先列你的语言，等得最久的在前面。哪怕一两句也好。",
    hint: {
      LISTEN: "对方想被倾听。说说你读到了什么就好，不用急着给办法。",
      ADVICE: "对方想要建议。说说换作你会怎么做，或你知道的办法。",
      SIMILAR: "对方想听相似经历。说说你自己遇到过的事。",
    },
    start: "不知道怎么开头，可以从一句接着写：",
    openers: {
      LISTEN: ["谢谢你说出来。听起来最难受的是", "我读完了。换作是我，可能也会", "想多听你说说，"],
      ADVICE: ["我会先试一件小事：", "我遇到差不多的情况时，有用的是", "想先问清楚一点："],
      SIMILAR: ["我也经历过，那时候", "我当时最难的是", "后来慢慢好起来，是因为"],
    },
    goOn: "接着写几个字就能发送。",
    mail: "收到第一条回应时，发邮件告诉我",
    mailHint: "只发这一封，邮件里不写帖子和回应的内容。",
    worried: "回应已经发出。你写的话让我们有点担心，如果你或对方此刻很难受，请先联系下面的求助资源。",
    hide: "收起",
    ops: {
      alerts: "社区危机提醒",
      hint: "先看原文判断。能打开的，可以直接在帖子下回应。处理后选一项。",
      kinds: { POST: "帖子", COMMENT: "评论" },
      results: { CONTACTED: "已联系本人", REPLIED: "已在帖子下回应", NO_DANGER: "确认没有危险" },
      deleted: "作者已经删除，不再显示原文。",
      closed: "现在不公开",
      open: "打开帖子",
      waiting: "还没人回应",
      hours: "已等 {n} 小时",
    },
  },
  ja: {
    order: "あなたの言語を先に、長く待っている順に並べています。ひとことでも力になります。",
    hint: {
      LISTEN: "聴いてほしいという投稿です。読んで感じたことを伝えるだけで十分です。解決策を急がなくて大丈夫です。",
      ADVICE: "アドバイスを求めている投稿です。自分ならどうするか、知っている方法を書いてみてください。",
      SIMILAR: "似た経験を聞きたいという投稿です。ご自身が経験したことを書いてみてください。",
    },
    start: "書き出しに迷ったら、ここから続けてみてください：",
    openers: {
      LISTEN: ["話してくれてありがとうございます。いちばんつらいのは、", "最後まで読みました。私だったらきっと、", "もう少し聞かせてほしいのは、"],
      ADVICE: ["私ならまず、小さなことから：", "似た状況のとき、役に立ったのは、", "先にひとつ確認させてください："],
      SIMILAR: ["私にも似た経験があります。あのころは、", "私がいちばん大変だったのは、", "少しずつ楽になったのは、"],
    },
    goOn: "続きを少し書くと送信できます。",
    mail: "最初の返信が届いたらメールで知らせる",
    mailHint: "メールはこの1通だけです。投稿や返信の内容は書きません。",
    worried: "返信を送りました。書いてくれた言葉が少し心配です。あなたや相手がいまつらいときは、まず下の相談窓口に連絡してください。",
    hide: "閉じる",
    ops: {
      alerts: "コミュニティの危機のお知らせ",
      hint: "まず原文を読んで判断してください。開けるものは、投稿にそのまま返信できます。対応後にひとつ選んでください。",
      kinds: { POST: "投稿", COMMENT: "コメント" },
      results: { CONTACTED: "本人に連絡した", REPLIED: "投稿に返信した", NO_DANGER: "危険はないと確認した" },
      deleted: "本人が削除したため、原文は表示しません。",
      closed: "いまは非公開",
      open: "投稿を開く",
      waiting: "まだ返信のない投稿",
      hours: "{n}時間経過",
    },
  },
  en: {
    order: "Your language first, longest wait at the top. Even a line or two helps.",
    hint: {
      LISTEN: "They want to be heard. Just say what you took in; there's no rush to offer fixes.",
      ADVICE: "They want advice. Say what you would do, or share something you know works.",
      SIMILAR: "They want similar stories. Share something you've been through yourself.",
    },
    start: "Not sure how to begin? Pick a line and carry on from there:",
    openers: {
      LISTEN: ["Thank you for saying this. It sounds like the hardest part is ", "I read all of it. In your place I might also ", "I'd like to hear more about "],
      ADVICE: ["I'd start with one small thing: ", "When I was in a similar spot, what helped was ", "Can I check one thing first: "],
      SIMILAR: ["I've been through this too. Back then ", "The hardest part for me was ", "Things slowly got better because "],
    },
    goOn: "Add a few words of your own to send it.",
    mail: "Email me when the first reply arrives",
    mailHint: "Just this one email. It never includes your post or the reply.",
    worried: "Your reply is posted. What you wrote worries us a little. If you or they are struggling right now, please reach out to the help resources below first.",
    hide: "Hide",
    ops: {
      alerts: "Crisis alerts: community",
      hint: "Read the original first. If it can be opened, you can reply right under the post. Then choose what was done.",
      kinds: { POST: "Post", COMMENT: "Comment" },
      results: { CONTACTED: "Contacted the person", REPLIED: "Replied under the post", NO_DANGER: "Confirmed no danger" },
      deleted: "The author has deleted this, so the text is no longer shown.",
      closed: "Not public right now",
      open: "Open the post",
      waiting: "No replies yet",
      hours: "waiting {n} h",
    },
  },
  ko: {
    order: "내 언어 먼저, 오래 기다린 순서예요. 한두 마디라도 힘이 돼요.",
    hint: {
      LISTEN: "들어 주길 바라는 글이에요. 읽고 느낀 걸 전하는 것으로 충분해요. 해결책은 서두르지 않아도 돼요.",
      ADVICE: "조언을 구하는 글이에요. 나라면 어떻게 할지, 알고 있는 방법을 적어 주세요.",
      SIMILAR: "비슷한 경험을 듣고 싶어 하는 글이에요. 직접 겪은 일을 적어 주세요.",
    },
    start: "어떻게 시작할지 모르겠다면, 한 문장을 골라 이어서 써 보세요:",
    openers: {
      LISTEN: ["이야기해 줘서 고마워요. 가장 힘든 건 ", "끝까지 읽었어요. 저였어도 아마 ", "조금 더 듣고 싶은 건 "],
      ADVICE: ["저라면 작은 것부터 해 볼 것 같아요: ", "비슷한 상황에서 도움이 됐던 건 ", "먼저 하나만 물어볼게요: "],
      SIMILAR: ["저도 겪어 봤어요. 그때는 ", "저에게 가장 힘들었던 건 ", "조금씩 나아진 건 "],
    },
    goOn: "몇 글자만 더 쓰면 보낼 수 있어요.",
    mail: "첫 답글이 달리면 메일로 알려 주기",
    mailHint: "메일은 이 한 통뿐이에요. 글과 답글의 내용은 적지 않아요.",
    worried: "답글을 올렸어요. 적어 주신 말이 조금 걱정돼요. 나나 상대방이 지금 많이 힘들다면 먼저 아래 도움 받을 곳에 연락해 주세요.",
    hide: "접기",
    ops: {
      alerts: "커뮤니티 위기 신호",
      hint: "먼저 원문을 읽고 판단해 주세요. 열 수 있는 글에는 바로 답글을 달 수 있어요. 처리한 뒤 결과를 하나 골라 주세요.",
      kinds: { POST: "글", COMMENT: "댓글" },
      results: { CONTACTED: "본인에게 연락함", REPLIED: "글에 답글을 남김", NO_DANGER: "위험 없음 확인" },
      deleted: "작성자가 삭제해서 원문은 보이지 않아요.",
      closed: "지금은 비공개",
      open: "글 열기",
      waiting: "아직 답글이 없는 글",
      hours: "{n}시간째 기다리는 중",
    },
  },
};
