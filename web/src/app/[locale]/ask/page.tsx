"use client";

import { useReducedMotion } from "@/lib/reducedMotion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Curtain, Ritual, SHUFFLE } from "@/components/divination/fx/Shuffle";
import { HelpResources } from "@/components/HelpResources";
import { useKeep } from "@/components/matter/Keep";
import { AskBack, MatterReading } from "@/components/matter/parts";
import { TopBar } from "@/components/shell/TopBar";
import { useI18n } from "@/i18n/provider";
import { scenes } from "@/i18n/scenes";
import { api } from "@/lib/api";
import { hitsCrisis } from "@/lib/divination";
import { loadCard, markFresh, sleep, useFresh } from "@/lib/fresh";
import { parse, scratch, useApi, useBrowserValue, useFormRound } from "@/lib/hooks";
import { ASK_QUESTION, MATTER_DRAFT, isScene, matterDraft, SCENES, type MatterDraft, type MatterDraw, type MatterSaved, type Scene } from "@/lib/matter";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";
import { uuid } from "@/lib/uuid";


/** 问一件事：选场景，可以写一句，为它抽一张牌，再约几天后回来看看 */
export default function AskPage() {
  const draft = useBrowserValue(() => scratch.raw(MATTER_DRAFT));
  // 恋爱专题会带着场景过来
  const preset = useBrowserValue(() => new URLSearchParams(window.location.search).get("scene"));
  const { user, ready } = useSession();
  const [round, done] = useFormRound();
  // 从恋爱专题、塔罗提问页带着问题过来：算一件新的事，重新开始，换一张新的牌。上次没登录时留下的草稿就此作废，
  // 不然页面会接着恢复旧的那件事，登录了还会把它自动存下来
  const asked = useBrowserValue(() => scratch.raw(ASK_QUESTION));
  const [brought, bring] = useState<{ no: string; round: number; text: string } | null>(null);
  useEffect(() => {
    const question = scratch.get<string>(ASK_QUESTION);
    if (!question) return;
    scratch.remove(ASK_QUESTION);
    scratch.remove(MATTER_DRAFT);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 只在打开时读一次浏览器里的内容
    bring({ no: uuid(), round, text: String(question).slice(0, 200) });
  }, [round]);
  if (draft === undefined || preset === undefined || asked || !ready) return <main className="min-h-dvh" />;
  const d = matterDraft(parse(draft));
  // 换了账号、带来新的草稿或换了场景入口时重新开始，不显示上一个人写的内容
  const now = brought?.round === round ? brought : null;
  return <Ask key={[user?.id, round, d?.key, preset, now?.no].join()} draft={d} question={now?.text ?? ""} preset={isScene(preset) ? preset : null} onSaved={done} />;
}

function Ask({ draft, question, preset, onSaved }: { draft: MatterDraft | null; question: string; preset: Scene | null; onSaved: () => void }) {
  const { t, href, locale } = useI18n();
  const c = scenes[locale];
  const router = useRouter();
  const { user } = useSession();
  const reduce = useReducedMotion();
  const terms = useApi<{ terms: string[] }>("/safety/terms");
  const { keep } = useKeep();
  // 牌由 key 决定：重试、登录前后和保存时都是同一张
  const [key] = useState(() => draft?.key ?? uuid());
  const [scene, setScene] = useState<Scene | null>(draft?.scene ?? preset);
  const [text, setText] = useState(draft?.question ?? question);
  const [card, setCard] = useState<MatterDraw | null>(null);
  const [casting, setCasting] = useState(false);
  const [busy, setBusy] = useState(draft !== null);
  const [err, setErr] = useState<string | null>(null);
  const [crisis, setCrisis] = useState(false);
  const fresh = useFresh(key);
  const locked = useRef(false);
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; };
  }, []);

  const save = (s: Scene, askIn: number | null, mail: boolean) =>
    api<MatterSaved>("/matters", { method: "POST", body: { key, scene: s, question: text, askIn, mail }, locale });

  function saved(result: MatterSaved, live: boolean) {
    scratch.remove(MATTER_DRAFT);
    onSaved();
    if (result.crisis) return setCrisis(true);
    if (!here.current) return;
    if (live) markFresh(`matter-${result.matter.id}-1`);
    router.replace(href(`/ask/${result.matter.id}`));
  }

  /** 带着草稿回来：已经登录就直接记下，没登录就把刚才那张牌重新摆出来 */
  async function restore(d: MatterDraft) {
    try {
      if (user) saved(await save(d.scene, d.askIn, d.mail), false);
      else setCard(await api<MatterDraw>("/matters/draw", { method: "POST", body: { key: d.key, scene: d.scene }, locale }));
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      setBusy(false);
    }
  }
  const resume = useRef(draft);
  useEffect(() => {
    const d = resume.current;
    resume.current = null;
    if (d) void restore(d);
  });

  async function draw() {
    if (!scene || locked.current) return;
    setErr(null);
    const words = text.trim();
    if (words) {
      if (!terms.data) {
        terms.reload();
        return setErr(c.checkFailed);
      }
      if (hitsCrisis(words, terms.data.terms)) return setCrisis(true);
    }
    locked.current = true;
    setBusy(true);
    setCasting(!reduce);
    const wait = !reduce && sleep(SHUFFLE);
    try {
      if (user && keep) {
        const [result] = await Promise.all([save(scene, null, false), wait]);
        if (!reduce) await loadCard(result.matter.draws[0].reading.card.number);
        saved(result, !reduce);
      } else {
        const [result] = await Promise.all([api<MatterDraw>("/matters/draw", { method: "POST", body: { key, scene }, locale }), wait]);
        if (!reduce) {
          await loadCard(result.reading.card.number);
          markFresh(key);
        }
        setCard(result);
        window.scrollTo(0, 0);
      }
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      locked.current = false;
      setCasting(false);
      setBusy(false);
    }
  }

  async function book(askIn: number | null, mail: boolean) {
    if (!scene || locked.current) return;
    if (!user) {
      scratch.set(MATTER_DRAFT, { key, scene, question: text, askIn, mail } satisfies MatterDraft);
      scratch.set("returnTo", "/ask");
      return router.push(href("/login"));
    }
    locked.current = true;
    setBusy(true);
    setErr(null);
    try {
      saved(await save(scene, askIn, mail), false);
    } catch (e) {
      setErr(errorText(t, e));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  if (crisis) {
    // 只显示求助资源：不抽牌，没有别的入口
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.help.title} backHref={href("/")} />
        <div className="flex flex-col gap-4 px-5 pb-8">
          <h2 className="serif text-[22px] font-bold">{t.journal.crisis}</h2>
          <p className="text-[15px] leading-7 text-muted">{c.crisis}</p>
          <HelpResources />
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip">
      {casting && <Ritual label={c.drawing} />}
      {fresh && <Curtain />}
      <TopBar title={c.title} onBack={card ? () => setCard(null) : undefined} />
      {card && scene ? (
        <div className="flex flex-col items-center gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <p className="text-center text-[15px] leading-6 text-muted">{text.trim() || c.untitled}</p>
          <MatterReading draw={card} scene={scene} live={fresh} />
          <AskBack busy={busy} initial={draft?.mail} onPick={book}>
            {!user && <p className="text-[13px] leading-6 text-muted">{c.guest}</p>}
          </AskBack>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <p className="text-center text-[12px] leading-5 text-soft">{t.common.entertainment} · {t.result.note}</p>
        </div>
      ) : draft && busy && !casting ? (
        <p role="status" className="mt-24 text-center text-muted">{t.common.loading}</p>
      ) : (
        <div className="flex flex-1 flex-col gap-5 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
          <h2 id="which" className="serif mt-3 text-[24px] font-semibold">{c.which}</h2>
          <div role="radiogroup" aria-labelledby="which" className="flex flex-wrap gap-2">
            {SCENES.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={scene === s}
                onClick={() => setScene(s)}
                className={`glass min-h-11 rounded-full px-4 text-[15px] ${scene === s ? "!bg-[var(--chip-on)] font-semibold ring-2 ring-[var(--tab-active)]" : ""}`}
              >
                {c.scenes[s].name}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-2">
            <span className="text-[14px] font-semibold">{c.write}</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={200} rows={3} placeholder={scene ? c.scenes[scene].example : undefined}
              className="field resize-none rounded-[20px] text-[16px] leading-7" />
            <span className="text-[12px] leading-5 text-soft">{c.writeHint}</span>
          </label>
          <div className="mt-auto flex flex-col items-center gap-3 pt-2">
            {err && <p role="alert" className="text-sm text-danger">{err}</p>}
            <button type="button" disabled={!scene || busy} onClick={draw} className="btn-primary w-full max-w-sm">{busy ? t.common.loading : c.draw}</button>
            <p className="text-center text-[12px] leading-5 text-muted">{c.rule}</p>
          </div>
        </div>
      )}
    </main>
  );
}
