"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Growth } from "@/components/divination/Growth";
import { ResultExits } from "@/components/divination/ResultExits";
import { TopBar } from "@/components/shell/TopBar";
import { SpreadBoard, spreadPrompt } from "@/components/tarot/SpreadBoard";
import { spreads } from "@/i18n/spreads";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { features } from "@/lib/stage";
import type { SpreadView } from "@/lib/spread";
import { errorText } from "@/lib/talk";

/** 回看以前抽过的一副 */
export default function PastSpreadPage() {
  const { id } = useParams<{ id: string }>();
  const { t, href, locale } = useI18n();
  const c = spreads[locale];
  const router = useRouter();
  const { user, ready } = useSession();
  const { data, error, reload } = useApi<SpreadView>(user ? `/tarot/draws/${encodeURIComponent(id)}` : null, locale, String(user?.id));
  const [busy, wait] = useState(false);
  const [failed, fail] = useState<string | null>(null);
  const back = "/tarot/spread/history";

  async function remove() {
    if (busy || !window.confirm(c.removeAsk)) return;
    wait(true);
    fail(null);
    try {
      await api(`/tarot/draws/${encodeURIComponent(id)}`, { method: "DELETE" });
      router.replace(href(back));
    } catch (e) {
      fail(errorText(t, e));
      wait(false);
    }
  }

  return (
    <main className="relative min-h-dvh overflow-x-clip pb-10">
      <TopBar title={data?.title ?? c.archive} backHref={href(back)} />
      <div className="flex flex-col gap-4 px-4">
        {ready && !user ? <Link href={href("/login")} onClick={() => scratch.set("returnTo", `${back}/${id}`)} className="btn-primary">{c.signin}</Link>
          : error ? <button type="button" className="btn-ghost glass" onClick={reload}>{errorText(t, error)} {t.common.retry}</button>
          : !data ? <p className="text-center text-muted">{t.common.loading}</p> : <>
            <h2 className="serif text-center text-lg text-accent">{formatDate(data.createdAt!, locale)}</h2>
            {data.question && <p className="px-2 text-center text-[15px] leading-7">{fmt(c.yours, { q: data.question })}</p>}
            <SpreadBoard key={data.id} view={data} shown>
              {features.membership && data.id !== null && <Growth draw={data.id} back={`${back}/${id}`} />}
              <ResultExits recommendation={null} note={c.kept} journal={{ kind: "SPREAD", label: `${data.title} · ${formatDate(data.createdAt!, locale)}`, prompt: spreadPrompt(data, c.reversed) }} />
              <button type="button" className="min-h-11 text-sm text-danger" disabled={busy} onClick={remove}>{c.remove}</button>
              {failed && <p role="alert" className="text-center text-sm text-danger">{failed}</p>}
            </SpreadBoard>
          </>}
        <p className="text-center text-xs text-muted">{t.common.entertainment}</p>
      </div>
    </main>
  );
}
