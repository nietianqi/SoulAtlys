// 在日生活文章的清单和链接。不依赖 React，可以在 Node 里直接测试。正文在 content/japan/articles/。

/** 公开窗口，只放官方页面的链接。电话号码、时间和语言会变，不抄进来 */
export type Office = "LIFE" | "WORK" | "DOCTOR" | "SAFETY" | "RIGHTS" | "LEARN";

/** 专题页上的分组，按这个顺序显示：心情和归属、和人相处、工作和语言、恋人和家人、手续和安心 */
export const GROUPS = ["FEEL", "PEOPLE", "WORK", "LOVE", "DAILY"] as const;
export type Group = (typeof GROUPS)[number];

type Article = {
  slug: string;
  group: Group;
  /** 相关的测评，没有开放时页面上不显示 */
  quiz: string;
  /** 可以直接用的两句日语，四种语言的页面共用，意思和用法写在各自的正文里 */
  say: readonly [string, string];
  /** 接着看的文章 */
  next: readonly string[];
  office?: Office;
  /** 和两个人的关系有关，放双人测评的入口 */
  pair?: boolean;
  /** 情绪可能比较重，放求助入口 */
  care?: boolean;
};

export const ARTICLES = [
  { slug: "lonely", group: "FEEL", quiz: "belonging", say: ["今度、お茶でもどうですか。", "少し話を聞いてもらえますか。"], next: ["make-friends", "homesick", "no-belonging"], care: true },
  { slug: "make-friends", group: "PEOPLE", quiz: "culture-fit", say: ["来週もいらっしゃいますか。", "よかったら、連絡先を交換しませんか。"], next: ["lonely", "read-the-air", "student-lonely"] },
  { slug: "coworkers-japanese", group: "WORK", quiz: "language-load", say: ["すみません、最後のところをもう一度お願いできますか。", "確認ですが、金曜までに出せばよいでしょうか。"], next: ["phone-calls", "japanese-fatigue", "workplace-relations"], office: "LEARN" },
  { slug: "workplace-relations", group: "WORK", quiz: "stress-sources", say: ["少しご相談したいことがあるのですが、お時間をいただけますか。", "どちらを先に進めればよいでしょうか。"], next: ["read-the-air", "coworkers-japanese", "treated-unfairly"], office: "WORK", care: true },
  { slug: "cross-cultural-love", group: "LOVE", quiz: "cross-culture", say: ["わたしの国ではこうなんだけど、あなたのところではどう？", "どちらが正しいかより、二人のやり方を決めたいな。"], next: ["foreign-partner", "meet-the-parents", "stay-or-leave"], pair: true },
  { slug: "foreign-partner", group: "LOVE", quiz: "cross-culture", say: ["いまの話、どう受け取ったか教えてくれる？", "うまく言えないから、ゆっくり話してもいい？"], next: ["cross-cultural-love", "meet-the-parents", "japanese-fatigue"], pair: true },
  { slug: "no-belonging", group: "FEEL", quiz: "belonging", say: ["ここに来ると、ほっとします。", "何か手伝えることはありますか。"], next: ["lonely", "stay-or-leave", "make-friends"], care: true },
  { slug: "student-lonely", group: "FEEL", quiz: "belonging", say: ["この授業、一緒に勉強しませんか。", "留学生の相談窓口はどこですか。"], next: ["make-friends", "homesick", "japanese-fatigue"], care: true },
  { slug: "phone-calls", group: "WORK", quiz: "language-load", say: ["少し聞き取りにくいので、ゆっくりお願いできますか。", "同じ内容をメールでも送っていただけますか。"], next: ["coworkers-japanese", "city-office", "see-a-doctor"], office: "LEARN" },
  { slug: "read-the-air", group: "PEOPLE", quiz: "culture-fit", say: ["こういうときは、どうするのが普通ですか。", "気づかなくてすみません。次から気をつけます。"], next: ["workplace-relations", "make-friends", "coworkers-japanese"] },
  { slug: "homesick", group: "FEEL", quiz: "japan-rhythm", say: ["最近、少し国が恋しいんです。", "わたしの国の料理、一緒に食べませんか。"], next: ["lonely", "parents-far-away", "stay-or-leave"], care: true },
  { slug: "japanese-fatigue", group: "WORK", quiz: "language-load", say: ["ことばがうまく出てこないので、少し待ってください。", "今日は疲れているので、ゆっくり話してもらえますか。"], next: ["coworkers-japanese", "phone-calls", "no-belonging"] },
  { slug: "see-a-doctor", group: "DAILY", quiz: "language-load", say: ["きのうの夜から、ここが痛いです。", "大事なところを、紙に書いていただけますか。"], next: ["city-office", "phone-calls", "earthquake-worry"], office: "DOCTOR" },
  { slug: "city-office", group: "DAILY", quiz: "language-load", say: ["この手紙が届きました。どの窓口に行けばいいですか。", "やさしい日本語で教えていただけますか。"], next: ["see-a-doctor", "phone-calls", "neighbor-noise"], office: "LIFE" },
  { slug: "meet-the-parents", group: "LOVE", quiz: "cross-culture", say: ["はじめまして。お会いできてうれしいです。", "何かお手伝いしましょうか。"], next: ["cross-cultural-love", "read-the-air", "foreign-partner"], pair: true },
  { slug: "parents-far-away", group: "LOVE", quiz: "parents-distance", say: ["家族のことで、休みをいただきたいのですが。", "国の家族と電話をするので、今日は先に失礼します。"], next: ["homesick", "stay-or-leave", "lonely"] },
  { slug: "stay-or-leave", group: "FEEL", quiz: "belonging", say: ["まだ決めていなくて、考えているところです。", "決まったら、お知らせします。"], next: ["no-belonging", "parents-far-away", "homesick"] },
  { slug: "earthquake-worry", group: "DAILY", quiz: "japan-rhythm", say: ["避難する場所はどこですか。", "さっきの揺れ、大丈夫でしたか。"], next: ["see-a-doctor", "city-office", "lonely"], office: "SAFETY", care: true },
  { slug: "treated-unfairly", group: "PEOPLE", quiz: "boundaries", say: ["いまの言い方は、少しつらかったです。", "理由を教えていただけますか。"], next: ["workplace-relations", "neighbor-noise", "no-belonging"], office: "RIGHTS", care: true },
  { slug: "neighbor-noise", group: "PEOPLE", quiz: "boundaries", say: ["ご迷惑をおかけしました。何時ごろの音でしょうか。", "教えてくださって、ありがとうございます。"], next: ["read-the-air", "treated-unfairly", "city-office"] },
] as const satisfies readonly Article[];

export type ArticleSlug = (typeof ARTICLES)[number]["slug"];

/** 正文。answer 先直接回答标题的问题，也用作搜索结果里的说明；notes 是两句日语的意思或用法 */
export type ArticleText = {
  name: string;
  title: string;
  answer: string;
  parts: readonly [readonly [string, string], readonly [string, string], readonly [string, string]];
  notes: readonly [string, string];
  step: string;
};
export type ArticleTexts = Record<ArticleSlug, ArticleText>;

export const articlePath = (slug: string) => `/japan/${slug}`;

export function findArticle(slug: string): (Article & { slug: ArticleSlug }) | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}
