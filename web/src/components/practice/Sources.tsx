import { SOURCES } from "@/lib/practice";

/** 页面最下面的出处，练习、情绪词表和讲健康的文章共用 */
export function Sources({ heading, keys }: { heading: string; keys: readonly (keyof typeof SOURCES)[] }) {
  return (
    <section aria-labelledby="sources" className="px-1 text-[13px] leading-6 text-muted">
      <h2 id="sources" className="font-semibold">{heading}</h2>
      <ul>{keys.map((key) => <li key={key}><a href={SOURCES[key][1]} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center underline">{SOURCES[key][0]}</a></li>)}</ul>
    </section>
  );
}
