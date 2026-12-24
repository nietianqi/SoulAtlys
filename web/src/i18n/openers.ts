import type { Locale } from "./config";

type Want = "LISTEN" | "ADVICE" | "SIMILAR";

/**
 * 回应帖子的几句开头，都没说完，要自己接着写。用的是帖子的语言，不是界面的语言，
 * 所以四种语言都要在脚本里，不放进 dict.ts。
 */
export const openers: Record<Locale, Record<Want, string[]>> = {
  "zh-Hans": {
    LISTEN: ["谢谢你说出来。听起来最难受的是", "我读完了。换作是我，可能也会", "想多听你说说，"],
    ADVICE: ["我会先试一件小事：", "我遇到差不多的情况时，有用的是", "想先问清楚一点："],
    SIMILAR: ["我也经历过，那时候", "我当时最难的是", "后来慢慢好起来，是因为"],
  },
  ja: {
    LISTEN: ["話してくれてありがとうございます。いちばんつらいのは、", "最後まで読みました。私だったらきっと、", "もう少し聞かせてほしいのは、"],
    ADVICE: ["私ならまず、小さなことから：", "似た状況のとき、役に立ったのは、", "先にひとつ確認させてください："],
    SIMILAR: ["私にも似た経験があります。あのころは、", "私がいちばん大変だったのは、", "少しずつ楽になったのは、"],
  },
  en: {
    LISTEN: ["Thank you for saying this. It sounds like the hardest part is ", "I read all of it. In your place I might also ", "I'd like to hear more about "],
    ADVICE: ["I'd start with one small thing: ", "When I was in a similar spot, what helped was ", "Can I check one thing first: "],
    SIMILAR: ["I've been through this too. Back then ", "The hardest part for me was ", "Things slowly got better because "],
  },
  ko: {
    LISTEN: ["이야기해 줘서 고마워요. 가장 힘든 건 ", "끝까지 읽었어요. 저였어도 아마 ", "조금 더 듣고 싶은 건 "],
    ADVICE: ["저라면 작은 것부터 해 볼 것 같아요: ", "비슷한 상황에서 도움이 됐던 건 ", "먼저 하나만 물어볼게요: "],
    SIMILAR: ["저도 겪어 봤어요. 그때는 ", "저에게 가장 힘들었던 건 ", "조금씩 나아진 건 "],
  },
};
