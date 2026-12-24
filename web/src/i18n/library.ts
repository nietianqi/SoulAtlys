import type { Group } from "../lib/pages.ts";
import type { Locale } from "./config";

/** 知识库：公开内容的目录 */
type Copy = {
  title: string;
  lead: string;
  /** 首页和探索页的唯一入口下面的一行 */
  hint: string;
  groups: Record<Group, string>;
  quizzes: string;
  /** 面包屑的名称，读屏软件会念 */
  here: string;
};

export const library: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "知识库",
    lead: "不用登录就能看的内容，按主题放在这里。",
    hint: "牌义、星座、恋爱和在日生活",
    groups: { cards: "占卜和牌义", sky: "星座和天象", love: "恋爱", japan: "在日本生活", assess: "心理测评", site: "关于本站" },
    quizzes: "看全部测评",
    here: "当前位置",
  },
  ja: {
    title: "ライブラリ",
    lead: "ログインしなくても見られるものを、テーマごとにまとめました。",
    hint: "カードの意味・星座・恋愛・日本での暮らし",
    groups: { cards: "占いとカードの意味", sky: "星座と天体", love: "恋愛", japan: "日本での暮らし", assess: "心理セルフチェック", site: "このサイトについて" },
    quizzes: "すべてのチェックを見る",
    here: "現在の場所",
  },
  en: {
    title: "Library",
    lead: "Everything you can read without signing in, sorted by topic.",
    hint: "Card meanings, zodiac, love and life in Japan",
    groups: { cards: "Readings and card meanings", sky: "Zodiac and sky", love: "Love", japan: "Living in Japan", assess: "Quizzes", site: "About this site" },
    quizzes: "See all quizzes",
    here: "You are here",
  },
  ko: {
    title: "라이브러리",
    lead: "로그인하지 않아도 볼 수 있는 내용을 주제별로 모았어요.",
    hint: "카드 의미·별자리·연애·일본 생활",
    groups: { cards: "점과 카드 의미", sky: "별자리와 천체", love: "연애", japan: "일본 생활", assess: "심리 테스트", site: "사이트 안내" },
    quizzes: "모든 테스트 보기",
    here: "현재 위치",
  },
};
