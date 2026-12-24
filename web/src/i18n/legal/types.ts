import type { FactKey } from "./facts";

/**
 * 正文里可以用两种标记：{operator} 换成 facts.ts 里的信息，[文字](/path) 是站内链接（自动加语言前缀），
 * [文字](https://…) 是站外链接。
 */
export type Block =
  | string // 一段
  | string[] // 列表
  | { rows: [name: string, text: string][] }; // 名目和说明

export type Section = { id: string; title: string; body: Block[] };

export type LegalDoc = { title: string; description: string; lead: Block[]; sections: Section[] };

export type Legal = {
  ui: {
    draft: string;
    effective: string;
    /** 待填信息的写法，{name} 换成 facts 里的名称 */
    pending: string;
    facts: Record<FactKey, string>;
    languages: string;
    /** 正文提到、但现在没有开放的功能，{names} 换成下面的名称。由 lib/stage.ts 的开关决定，正文不用跟着改 */
    closed: string;
    names: { companions: string; study: string };
  };
  terms: LegalDoc;
  privacy: LegalDoc;
};
