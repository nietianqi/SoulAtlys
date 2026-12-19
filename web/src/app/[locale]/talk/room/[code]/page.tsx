"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { errorText, formatClock, formatSlot, useNow, yen, type Msg, type RoomView } from "@/lib/talk";

/**
 * 会谈室（PRD F10）：开始前 10 分钟开放等候区，在线时每 15 秒报一次心跳，服务端据此计算有效时长。
 * 文字倾诉在这里聊天；语音和视频的实时通话尚未接入（README 已列为未完成），这里只做设备测试和在线记录。
 */
export default function RoomPage() {
  const { code } = useParams<{ code: string }>();
  const { t, href, locale } = useI18n();
  const room = useApi<RoomView>(`/talk/rooms/${code}`, locale);
  const { setData, reload } = room;
  const r = room.data;
  const now = useNow(15_000);
  const [crisis, setCrisis] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const live = Boolean(r?.canEnter && !r.ended);
  // 心跳：在会谈室时每 15 秒一次，离开页面时告诉服务端（直接关掉页面时，服务端按 45 秒没有心跳处理）
  useEffect(() => {
    if (!live) return;
    const beat = () =>
      api<RoomView>(`/talk/rooms/${code}/heartbeat`, { method: "POST", locale })
        .then(setData)
        .catch((e: unknown) => setErr(errorText(t, e)));
    const first = window.setTimeout(beat, 0);
    const id = window.setInterval(beat, 15_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      api(`/talk/rooms/${code}/leave`, { method: "POST" }).catch(() => undefined);
    };
  }, [live, code, locale, setData, t]);

  // 文字会谈进行中每 3 秒取一次新消息
  const polling = Boolean(r && r.mode === "TEXT" && r.started && !r.ended);
  useEffect(() => {
    if (!polling) return;
    const id = window.setInterval(reload, 3000);
    return () => window.clearInterval(id);
  }, [polling, reload]);

  const back = r?.role === "PROVIDER" ? href("/work") : href(`/talk/bookings/${code}`);
  const left = r && now !== null ? Math.max(0, Math.ceil((Date.parse(r.endsAt) - now) / 60_000)) : null;

  return (
    <main className="flex h-dvh flex-col">
      <TopBar title={t.room.title} backHref={back} />
      {room.error && (
        <div className="mx-5 mt-10">
          <Notice tone="danger">{errorText(t, room.error)}</Notice>
        </div>
      )}
      {r && (
        <>
          <div className="flex flex-col gap-2 px-5 pb-2">
            <div className="glass flex items-center gap-3 rounded-[20px] px-4 py-3">
              <span className={`size-2.5 rounded-full ${r.counterpartOnline ? "bg-emerald-500" : "bg-[var(--soft)]"}`} />
              <span className="flex-1 text-[14px]">
                <span className="font-semibold">{r.role === "USER" ? r.providerName : t.room.them}</span>
                <span className="ml-2 text-muted">{r.counterpartOnline ? t.room.online : t.room.away}</span>
              </span>
              <span className="text-[13px] text-muted">
                {r.ended ? t.room.ended : r.started ? fmt(t.room.left, { m: left ?? "" }) : `${formatClock(r.startsAt, locale)}–${formatClock(r.endsAt, locale)}`}
              </span>
            </div>
            {!r.started && !r.ended && (
              <Notice>{r.canEnter ? fmt(t.room.waitingBody, { time: formatSlot(r.startsAt, locale) }) : t.room.notYet}</Notice>
            )}
            {r.role === "PROVIDER" && r.share && (
              <Notice tone="accent">
                {t.room.share}：{r.share}
              </Notice>
            )}
            {(crisis || (r.role === "USER" && r.crisis)) && (
              <div className="glass rounded-[20px] p-4">
                <p className="mb-2 text-[14px] leading-6 text-danger">{t.room.crisis}</p>
                <HelpResources compact />
              </div>
            )}
            {err && <Notice tone="danger">{err}</Notice>}
          </div>

          {r.mode === "TEXT" ? (
            <Chat room={r} onSent={(m, c) => { setData({ ...r, messages: [...r.messages, m] }); if (c) setCrisis(true); }} onError={setErr} />
          ) : (
            <Devices room={r} />
          )}

          {r.ended && (
            <div className="flex flex-col gap-2 px-5 pb-[max(16px,env(safe-area-inset-bottom))]">
              {r.role === "USER" ? (
                <Notice>
                  {fmt(t.room.endedBody, { n: r.effectiveMinutes ?? 0 })}
                  {r.refunded > 0 && ` ${fmt(t.bookings.refunded, { n: yen(r.refunded, locale) })}`}
                </Notice>
              ) : (
                <Notice>{t.room.providerClosed}</Notice>
              )}
              {r.role === "USER" && r.referral && (
                <Link href={href("/talk?type=counsel")} className="btn-ghost glass w-full">
                  {t.bookings.toCounsel}
                </Link>
              )}
            </div>
          )}

          {r.role === "PROVIDER" && r.kind === "LISTENER" && r.started && (
            <div className="px-5 pb-[max(12px,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={r.referral}
                onClick={() => api(`/talk/rooms/${code}/referral`, { method: "POST" }).then(reload).catch((e: unknown) => setErr(errorText(t, e)))}
                className="btn-ghost glass w-full !min-h-11 text-[14px]"
              >
                {r.referral ? t.room.referralDone : t.room.referral}
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}

function Chat({ room, onSent, onError }: { room: RoomView; onSent: (m: Msg, crisis: boolean) => void; onError: (e: string) => void }) {
  const { t, locale } = useI18n();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const mine = room.role;
  const canSend = room.started && !room.ended && room.canEnter;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [room.messages.length]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    try {
      const res = await api<{ message: Msg; crisis: boolean }>(`/talk/rooms/${room.code}/messages`, { method: "POST", body: { body } });
      setText("");
      onSent(res.message, res.crisis);
    } catch (e) {
      onError(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-5 py-2">
        {room.messagesClosed && <p className="text-center text-[13px] text-soft">{t.room.providerClosed}</p>}
        {room.messages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.sender === mine ? "items-end" : "items-start"}`}>
            <p
              className={`max-w-[80%] whitespace-pre-wrap rounded-[18px] px-4 py-2 text-[15px] leading-6 ${
                m.sender === mine ? "bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] text-[var(--on-primary)]" : "glass"
              }`}
            >
              {m.body}
            </p>
            <span className="mt-0.5 text-[11px] text-soft">{formatClock(m.at, locale)}</span>
          </div>
        ))}
        <div ref={end} />
        {room.ended && room.role === "USER" && <p className="py-2 text-center text-[12px] text-soft">{t.room.closed}</p>}
      </div>
      {canSend && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2"
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={1}
            placeholder={t.room.placeholder}
            className="field max-h-32 flex-1 resize-none"
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label={t.room.send} className="btn-primary !min-h-12 !px-4">
            <Icon name="chat" size={20} />
          </button>
        </form>
      )}
    </>
  );
}

function Devices({ room }: { room: RoomView }) {
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const test = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: room.mode === "VIDEO" });
      stream.getTracks().forEach((track) => track.stop());
      setState("ok");
    } catch {
      setState("fail");
    }
  };
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="glass flex size-24 items-center justify-center rounded-full">
        <Icon name={room.mode === "VIDEO" ? "globe" : "chat"} size={40} />
      </span>
      {!room.ended && (
        <>
          <button type="button" onClick={test} className="btn-ghost glass">
            {t.room.device}
          </button>
          {state === "ok" && <p className="text-[14px] text-accent">{t.room.deviceOk}</p>}
          {state === "fail" && <p className="text-[14px] text-danger">{t.room.deviceFail}</p>}
          <p className="text-[13px] leading-6 text-muted">{t.room.rtcPending}</p>
        </>
      )}
    </div>
  );
}
