import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DetailRows } from "@/components/divination/Detail";
import type { IconName } from "@/components/icons";
import { SkyLinks } from "@/components/sky/SkyLinks";
import { library, toolGuides } from "@/content/tools";
import { isLocale, type Locale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { notes } from "@/i18n/notes";
import { stars } from "@/i18n/stars";
import { ASTRO_GLYPHS, lifePathSteps } from "@/lib/divination";
import { pageCopy } from "@/lib/pageCopy";
import { PUBLIC_PAGES } from "@/lib/pages";
import { NUMBER_EXAMPLES, TOOL_LINKS, type ToolPath } from "@/lib/tools";
import { GuideFold } from "./GuideFold";
import css from "./guide.module.css";

type Props = { params: Promise<{ locale: string }>; path: ToolPath };

const ICONS: Record<string, IconName> = {
  "/tarot/daily": "sparkle", "/tarot/guide": "book", "/tarot/questions": "chat", "/lenormand": "cards", "/love": "heart", "/match": "pair",
  "/astro-dice": "orbit", "/chart": "orbit", "/zodiac": "moon", "/sky": "moon", "/lot": "lot", "/wheel": "wheel",
};

/**
 * 工具下面的说明：先一句话回答，再讲怎么用、列出对照表、回答常见问题。
 * 由 page.tsx 作为 children 传给工具（工具本身是客户端组件），文字只在服务端渲染，不带进浏览器的脚本。出了结果就收成一行，点开还能看，见 GuideFold。
 */
export async function ToolGuide({ params, path }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const { faq, more, pages } = toolGuides[locale];
  const guide = pages[path];
  const [a, b] = NUMBER_EXAMPLES.map(([year, month, day]) => lifePathSteps(year, month, day).map((s) => `${s.digits.split("").join("+")}=${s.sum}`).join(" → "));
  const table = lists[path]?.(locale);
  const links = TOOL_LINKS[path].filter((to) => PUBLIC_PAGES.some((p) => p.path === to && p.open !== false));
  return (
    // 收起来时写对照表的名字，那是多数人回来要找的。抽签的表只有题目，不如写怎么读
    <GuideFold title={guide.title} more={path === "/lot" ? undefined : guide.list?.[0]}>
      <section aria-labelledby="guide" className="relative z-10 flex flex-col gap-3 px-4 pb-4 pt-8 text-left [&:lang(ko)]:break-keep">
        <header className="flex flex-col gap-1.5 px-1 pb-1">
          <h2 id="guide" className="serif text-[21px] font-bold leading-snug">{guide.title}</h2>
          <p className="text-[15px] leading-7 text-muted">{guide.lead}</p>
        </header>
        {guide.parts.map(([heading, body]) => (
          <section key={heading} className="glass rounded-[22px] px-5 py-4">
            <h3 className="text-[16px] font-semibold">{heading}</h3>
            <p className="mt-1.5 text-[15px] leading-7">{body.replace("{a}", a).replace("{b}", b)}</p>
          </section>
        ))}
        {guide.list && table && (
          <section aria-labelledby="guide-list" className="flex flex-col gap-2.5 pt-3">
            <header className="px-1">
              <h2 id="guide-list" className="serif text-[19px] font-semibold leading-snug">{guide.list[0]}</h2>
              <p className="mt-1 text-[14px] leading-6 text-muted">{guide.list[1]}</p>
            </header>
            {table}
          </section>
        )}
        <section aria-labelledby="guide-faq" className="flex flex-col gap-2.5 pt-3">
          <h2 id="guide-faq" className="serif px-1 text-[19px] font-semibold">{faq}</h2>
          <div className="glass flex flex-col divide-y divide-[var(--glass-border)] rounded-[22px] px-5">
            {guide.faq.map(([question, answer]) => (
              <div key={question} className="py-3.5">
                <h3 className="text-[15px] font-semibold leading-6">{question}</h3>
                <p className="mt-1 text-[15px] leading-7 text-muted">{answer}</p>
              </div>
            ))}
          </div>
        </section>
        {links.length > 0 && (
          <nav aria-label={more} className="pt-3">
            <SkyLinks items={links.map((to) => ({ href: `/${locale}${to}`, icon: ICONS[to], name: pageCopy(locale, to).name }))} />
          </nav>
        )}
      </section>
    </GuideFold>
  );
}

/** 各工具自己的对照表。内容来自内容库或界面文字，不在这里另写 */
const lists: Partial<Record<ToolPath, (locale: Locale) => ReactNode>> = {
  "/astro-dice": (locale) => {
    const s = stars[locale];
    const n = notes[locale];
    const dice = [
      { names: s.bodies, words: s.focus, texts: n.bodies, mark: (i: number) => ASTRO_GLYPHS[0][i] + "\uFE0E" },
      { names: s.signs, words: s.style, texts: n.signs, mark: (i: number) => ASTRO_GLYPHS[1][i] + "\uFE0E" },
      { names: s.area, words: [], texts: n.houses, mark: (i: number) => String(i + 1) },
    ];
    return dice.map(({ names, words, texts, mark }, die) => (
      <section key={die} className="glass rounded-[22px] px-5 py-4">
        <h3 className="text-[16px] font-semibold">{s.labels[die]}</h3>
        <ul className="mt-1 divide-y divide-[var(--glass-border)]">
          {names.map((name, i) => (
            <li key={name} className="flex gap-3 py-2.5">
              <span className="serif w-8 shrink-0 text-center text-[24px] leading-8 text-accent [font-variant-emoji:text]">{mark(i)}</span>
              <span className="min-w-0 text-[15px] leading-6">
                <strong className="font-semibold">{name}</strong>
                {words[i] && <span className="text-muted"> · {words[i]}</span>}
                <span className="block text-[14px] text-muted">{texts[i]}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    ));
  },
  "/numerology": (locale) => (
    <ul className="glass divide-y divide-[var(--glass-border)] rounded-[22px] px-5">
      {library[locale].numbers.map(({ number, title, profile, detail }) => (
        <li key={number} className="flex gap-3 py-3.5">
          <span className="serif w-9 shrink-0 text-center text-[24px] font-bold leading-8 text-accent">{number}</span>
          <div className="min-w-0 text-[15px] leading-7">
            <h3 className="font-semibold">{title}</h3>
            <p className="text-[13px] leading-5 text-muted">{detail.keywords.join(" · ")}</p>
            <p className="mt-1">{profile.traits}</p>
          </div>
        </li>
      ))}
    </ul>
  ),
  "/match": (locale) => {
    const t = getMessages(locale).match;
    return Object.entries(library[locale].match.pairs).map(([key, pair]) => (
      <section key={key} className="glass rounded-[22px] px-5 py-4">
        <h3 className="text-[16px] font-semibold">{pair.title}</h3>
        <p className="mt-1.5 text-[15px] leading-7">{pair.rhythm}</p>
        <p className="mt-1.5 text-[14px] leading-6 text-muted">{t.friction}{locale === "en" || locale === "ko" ? ": " : "："}{pair.friction}</p>
      </section>
    ));
  },
  "/lot": (locale) => {
    const t = getMessages(locale).lot;
    const { lots } = library[locale];
    const [lot] = lots;
    return (
      <>
        <section className="glass rounded-[22px] px-5 py-4">
          <h3 className="serif text-center text-[19px] font-bold">{lot.term}</h3>
          <p className="serif mt-1.5 whitespace-pre-line text-center text-[16px] leading-7">{lot.verse}</p>
          <p className="my-2.5 text-[15px] leading-7">{lot.reading}</p>
          <DetailRows rows={[[t.wish, lot.wish], [t.people, lot.people], [t.work, lot.work], [t.love, lot.love], [t.step, lot.step]]} />
        </section>
        <ol className="flex flex-wrap gap-1.5">
          {lots.map(({ number, term }) => (
            <li key={number} className="rounded-full bg-[var(--chip-on)] px-3 py-1 text-[13px] text-muted ring-1 ring-[var(--glass-border)]">{number} {term}</li>
          ))}
        </ol>
      </>
    );
  },
  "/lenormand": (locale) => {
    const t = getMessages(locale).lenormand;
    return (
      <div className={css.cards}>
        {library[locale].lenormand.map((card) => (
          <details key={card.number} className="glass rounded-[20px]">
            <summary>
              <b>{card.number}</b>
              <h3>{card.name}</h3>
              {card.nameEn !== card.name && <i lang="en">{card.nameEn}</i>}
              <span>{card.topic}</span>
            </summary>
            <p><em>{t.symbol}</em>{card.symbol}</p>
            <p><em>{t.love}</em>{card.love}</p>
            <p><em>{t.work}</em>{card.work}</p>
          </details>
        ))}
      </div>
    );
  },
};
