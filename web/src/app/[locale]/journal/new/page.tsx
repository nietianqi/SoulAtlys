"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { emptyText, EntryFields, hasContent, ReminderField, reminderBody, reminderOff, textBody, type EntryText, type Reminder } from "@/components/journal/parts";
import { TopBar } from "@/components/shell/TopBar";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { parse, scratch, useBrowserValue, useFormRound } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { errorText } from "@/lib/talk";
import type { JournalSaved, JournalSource } from "@/lib/types";
import { uuid } from "@/lib/uuid";

type Source = { kind: JournalSource; label: string; prompt: string };
/** 登录前写了一半的内容，连同这次保存的 clientKey 一起留在本次浏览里 */
type Draft = { text: EntryText; reminder: Reminder; clientKey: string };
const DRAFT = "journalDraft";

/** 先从本次浏览里读出来源和草稿，再交给编辑区作为初始值 */
export default function JournalNewPage() {
  const source = useBrowserValue(() => scratch.raw("journalSource"));
  const draft = useBrowserValue(() => scratch.raw(DRAFT));
  const { user, ready } = useSession();
  const [round, done] = useFormRound();
  if (source === undefined || draft === undefined || !ready) return <main className="min-h-dvh" />;
  const d = parse<Draft>(draft);
  // 换了账号或带来新的草稿时也重新开始，不显示上一个人写的内容
  return <JournalEditor key={[user?.id, round, d?.clientKey].join()} source={parse<Source>(source)} draft={d?.text ? d : null} onSaved={done} />;
}

function JournalEditor({ source, draft, onSaved }: { source: Source | null; draft: Draft | null; onSaved: () => void }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const { user, ready } = useSession();
  const [text, setText] = useState<EntryText>(draft?.text ?? emptyText);
  const [reminder, setReminder] = useState<Reminder>(draft?.reminder ?? reminderOff);
  // 同一次保存（含网络失败后重试）用同一个 clientKey，服务端不会多存一条
  const [clientKey] = useState(() => draft?.clientKey ?? uuid());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [crisisId, setCrisisId] = useState<number | null>(null);

  const hasStep = Boolean(text.nextStep.trim());
  const remind = hasStep ? reminderBody(reminder) : { remindAt: null, remindMail: false };
  const canSave = hasContent(text) && remind !== null && !busy;

  const save = async () => {
    if (!canSave || !remind) return;
    if (!user) {
      scratch.set(DRAFT, { text, reminder, clientKey } satisfies Draft);
      scratch.set("returnTo", "/journal/new");
      router.push(href("/login"));
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const r = await api<JournalSaved>("/entries", {
        method: "POST",
        body: { clientKey, ...textBody(text), ...remind, sourceKind: source?.kind ?? null, sourceLabel: source?.label ?? null },
      });
      onSaved();
      scratch.remove(DRAFT);
      scratch.remove("journalSource");
      if (r.crisis) {
        setCrisisId(r.entry.id);
        setBusy(false);
      } else {
        router.replace(href(`/journal/${r.entry.id}`));
      }
    } catch (e) {
      // 保留当前输入，可以直接重试
      setErr(errorText(t, e));
      setBusy(false);
    }
  };

  if (crisisId !== null) {
    return (
      <main className="flex min-h-dvh flex-col">
        <TopBar title={t.help.title} backHref={href(`/journal/${crisisId}`)} />
        <div className="flex flex-col gap-4 px-5 pb-8">
          <h2 className="serif text-[22px] font-bold">{t.journal.crisis}</h2>
          <p className="text-[15px] leading-7 text-muted">{t.journal.crisisBody}</p>
          <HelpResources />
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.journal.new} />
      <div className="flex flex-1 flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {source && (
          <div className="glass flex flex-col gap-1 rounded-[20px] px-4 py-3">
            <span className="flex items-center gap-1.5 text-[12px] text-muted">
              <Icon name="sparkle" size={12} className="text-accent" />
              {fmt(t.journal.from, { source: source.label })}
            </span>
            {source.prompt && <span className="text-[15px] leading-6">{source.prompt}</span>}
          </div>
        )}

        <EntryFields value={text} onChange={setText} />
        {hasStep && <ReminderField value={reminder} onChange={setReminder} />}

        {ready && !user && <p className="text-[13px] leading-6 text-muted">{t.journal.loginFirst}</p>}
        {!hasContent(text) && <p className="text-[12px] text-soft">{t.journal.needOne}</p>}
        {err && (
          <p role="alert" className="text-sm text-danger">
            {err}
          </p>
        )}

        <button type="button" onClick={save} disabled={!canSave} className="btn-primary mt-auto">
          {user ? t.journal.save : t.login.submit}
        </button>
        <p className="flex items-center justify-center gap-1.5 text-[12px] text-soft">
          <Icon name="lock" size={13} />
          {t.common.privateOnly}
          <span aria-hidden="true">·</span>
          <Link href={href("/help")} className="text-danger">
            {t.common.help}
          </Link>
        </p>
      </div>
    </main>
  );
}
