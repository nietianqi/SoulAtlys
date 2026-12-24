import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { TopBar } from "@/components/shell/TopBar";
import { isLocale, localeNames, locales, type Locale } from "@/i18n/config";
import { legal } from "@/i18n/legal";
import { draft, facts, type FactKey } from "@/i18n/legal/facts";
import type { Block } from "@/i18n/legal/types";
import { pageMetadata } from "@/lib/site";
import { features } from "@/lib/stage";

type Doc = "terms" | "privacy";

const paths: Record<Doc, string> = { terms: "/terms", privacy: "/privacy-policy" };

export function legalMetadata(locale: string, doc: Doc): Metadata {
  const { title, description } = legal[isLocale(locale) ? locale : "zh-Hans"][doc];
  return pageMetadata(isLocale(locale) ? locale : "zh-Hans", paths[doc], title, description);
}

/** 服务条款、隐私政策。不登录也能看，内容在 i18n/legal/ */
export function LegalPage({ locale, doc }: { locale: string; doc: Doc }) {
  if (!isLocale(locale)) notFound();
  const { ui, [doc]: content } = legal[locale];
  // 服务条款里只提到陪伴者
  const closed = [!features.companions && ui.names.companions, doc === "privacy" && !features.study && ui.names.study].filter((x) => x !== false);
  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={content.title} />
      <article className="flex flex-col gap-7 px-5 pb-8 text-[15px] leading-7 [overflow-wrap:anywhere] [&:lang(ko)]:break-keep">
        <header className="flex flex-col gap-3">
          {draft && <p className="glass rounded-[18px] px-4 py-3 text-[13px] leading-6 text-accent">{ui.draft}</p>}
          <p className="text-[13px] text-muted">
            <Rich text={ui.effective} locale={locale} />
          </p>
          <Blocks body={content.lead} locale={locale} />
          {closed.length > 0 && <p className="text-[14px] leading-7 text-muted">{ui.closed.replace("{names}", closed.join(locale === "zh-Hans" || locale === "ja" ? "、" : ", "))}</p>}
        </header>
        {content.sections.map((s) => (
          <section key={s.id} aria-labelledby={`${doc}-${s.id}`} className="flex flex-col gap-3">
            <h2 id={`${doc}-${s.id}`} className="text-[18px] font-semibold leading-snug">
              {s.title}
            </h2>
            <Blocks body={s.body} locale={locale} />
          </section>
        ))}
      </article>
      <footer className="mt-auto flex flex-col gap-1 border-t border-line px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-3">
        <LegalLinks />
        <nav aria-label={ui.languages} className="flex flex-wrap justify-center gap-x-6 text-[13px] text-muted">
          {/* 换语言要整页重新加载，和「我的」里切换语言一样，所以不用 Link */}
          {locales
            .filter((l) => l !== locale)
            .map((l) => (
              <a key={l} href={`/${l}${paths[doc]}`} lang={l} hrefLang={l} className="flex min-h-11 items-center">
                {localeNames[l]}
              </a>
            ))}
        </nav>
      </footer>
    </main>
  );
}

function Blocks({ body, locale }: { body: Block[]; locale: Locale }) {
  return body.map((block, i) => {
    if (typeof block === "string") {
      return (
        <p key={i}>
          <Rich text={block} locale={locale} />
        </p>
      );
    }
    if (Array.isArray(block)) {
      return (
        <ul key={i} className="flex list-disc flex-col gap-1.5 pl-5 marker:text-soft">
          {block.map((item) => (
            <li key={item}>
              <Rich text={item} locale={locale} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <dl key={i} className="glass flex flex-col rounded-[22px] px-4">
        {block.rows.map(([name, text]) => (
          <div key={name} className="flex flex-col gap-0.5 border-b border-line py-3 last:border-b-0">
            <dt className="text-[14px] font-semibold">{name}</dt>
            <dd className="text-[14px] leading-6 text-muted">
              <Rich text={text} locale={locale} />
            </dd>
          </div>
        ))}
      </dl>
    );
  });
}

const link = "text-tab underline underline-offset-4";

/** 把正文里的 {operator} 和 [文字](/path) 换成信息和链接，写法见 i18n/legal/types.ts */
function Rich({ text, locale }: { text: string; locale: Locale }): ReactNode {
  return text.split(/(\{\w+\}|\[[^\]]+\]\([^)]+\))/).map((part, i) => {
    const fact = /^\{(\w+)\}$/.exec(part);
    if (fact) return <FactText key={i} name={fact[1] as FactKey} locale={locale} />;
    const [, label, target] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part) ?? [];
    if (!target) return part;
    return target.startsWith("/") ? (
      <Link key={i} href={`/${locale}${target}`} className={link}>
        {label}
      </Link>
    ) : (
      <a key={i} href={target} target="_blank" rel="noopener noreferrer" className={link}>
        {label}
      </a>
    );
  });
}

function FactText({ name, locale }: { name: FactKey; locale: Locale }) {
  const fact = facts[name];
  const value = typeof fact === "string" ? fact : fact[locale];
  const { ui } = legal[locale];
  if (!value) {
    return (
      <mark className="rounded-md bg-[var(--chip-on)] px-1.5 py-0.5 font-semibold text-danger">
        {ui.pending.replace("{name}", ui.facts[name])}
      </mark>
    );
  }
  if (name === "email") {
    return (
      <a href={`mailto:${value}`} className={link}>
        {value}
      </a>
    );
  }
  if (name === "effective") {
    return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));
  }
  return value;
}
