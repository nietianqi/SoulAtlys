"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { HelpResources } from "@/components/HelpResources";
import { Icon } from "@/components/icons";
import { AfterTalk } from "@/components/talk/AfterTalk";
import { TopBar } from "@/components/shell/TopBar";
import { Notice } from "@/components/ui";
import { aftertalk } from "@/i18n/aftertalk";
import { fmt, useI18n } from "@/i18n/provider";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { errorText, formatClock, formatSlot, useNow, yen, type Booking, type Msg, type RoomView } from "@/lib/talk";

/**
 * 会谈室（PRD F10）：开始前 10 分钟开放等候区，在线时每 15 秒报一次心跳，服务端据此计算有效时长。
 * 文字倾诉在这里聊天；语音和视频的实时通话尚未接入（README 已列为未完成），这里只做设备测试和在线记录。
 */
export default function RoomPage() {
  const { code } = useParams<{ code: string }>();
  const { t, href, locale } = useI18n();
  const room = useApi<RoomView>(`/talk/rooms/${code}`, locale);
  const { setData, reload } = room;
  // 取消息时偶尔断一次网：留着上一次的内容继续取，不算离开
  const [last, setLast] = useState<RoomView | null>(null);
  if (room.data && room.data !== last) setLast(room.data);
  const kept = last?.code === code && !(room.error && !passing(room.error)) ? last : null;
  const r = room.data ?? kept;
  const now = useNow(15_000);
  const [crisis, setCrisis] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const live = Boolean(r?.canEnter && !r.ended);
  const arrived = useEffectEvent((v: RoomView) => setData(v));
  const failed = useEffectEvent((e: unknown) => {
    // 到点以后不能再报到：重新读一次，换成结束的样子。断网一次不提示，下一次会补上
    if (e instanceof ApiError && e.code === "ROOM_CLOSED") reload();
    else if (!passing(e)) setErr(errorText(t, e));
  });
  // 心跳：在会谈室时每 15 秒一次，离开页面时告诉服务端（直接关掉页面时，服务端按 45 秒没有心跳处理）。
  // 有效时长按在场时间算，所以依赖里不能放每次取消息都会变的东西，否则会被记成反复离开
  useEffect(() => {
    if (!live) return;
    const beat = () =>
      api<RoomView>(`/talk/rooms/${code}/heartbeat`, { method: "POST", locale })
        .then((v) => arrived(v))
        .catch((e: unknown) => failed(e));
    const first = window.setTimeout(beat, 0);
    const id = window.setInterval(beat, 15_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      api(`/talk/rooms/${code}/leave`, { method: "POST" }).catch(() => undefined);
    };
  }, [live, code, locale]);

  // 文字会谈进行中每 3 秒取一次新消息
  const polling = Boolean(r && r.mode === "TEXT" && r.started && !r.ended);
  useEffect(() => {
    if (!polling) return;
    const id = window.setInterval(reload, 3000);
    return () => window.clearInterval(id);
  }, [polling, reload]);

  const back = r?.role === "PROVIDER" ? href("/work") : href(`/talk/bookings/${code}`);
  // 本人谈完以后先看下一步，聊天记录收在下面
  const done = r?.role === "USER" && r.ended;
  const left = r && now !== null ? Math.max(0, Math.ceil((Date.parse(r.endsAt) - now) / 60_000)) : null;

  return (
    <main className={`flex flex-col ${done ? "min-h-dvh" : "h-dvh"}`}>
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
              {!r.ended && <span className={`size-2.5 rounded-full ${r.counterpartOnline ? "bg-emerald-500" : "bg-[var(--soft)]"}`} />}
              <span className="flex flex-1 gap-2 text-[14px]">
                {r.role === "USER" && <span className="font-semibold">{r.providerName}</span>}
                {!r.ended && <span className="text-muted">{r.counterpartOnline ? t.room.online : t.room.away}</span>}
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

          {done ? <Ended room={r} /> : r.mode === "TEXT" ? (
            <Chat room={r} onSent={(m, c) => { setData({ ...r, messages: [...r.messages, m] }); if (c) setCrisis(true); }} onError={setErr} />
          ) : (
            <Devices room={r} />
          )}

          {r.ended && r.role === "PROVIDER" && !r.messagesClosed && (
            <div className="px-5 pb-[max(16px,env(safe-area-inset-bottom))]">
              <Notice>{t.room.providerClosed}</Notice>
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

/** 断网或服务端一时没有响应，过几秒会自己恢复 */
function passing(e: unknown) {
  return !(e instanceof ApiError) || e.status === 0 || e.status >= 500;
}

/** 本人谈完以后：结算好就显示有效时长和下一步。结算由服务端定时做，最多等半分钟左右 */
function Ended({ room: r }: { room: RoomView }) {
  const { t, href, locale } = useI18n();
  const c = aftertalk[locale];
  const booking = useApi<Booking>(`/talk/bookings/${r.code}`, locale);
  const { reload } = booking;
  const b = booking.data;
  const waiting = !b || b.status === "BOOKED" || b.status === "IN_PROGRESS";
  useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(reload, 4000);
    return () => window.clearInterval(id);
  }, [waiting, reload]);

  return (
    <div className="flex flex-col gap-4 px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-2">
      <h2 className="serif text-center text-[22px] font-bold">{c.ended}</h2>
      {waiting ? <p role="status" className="text-center text-[14px] leading-7 text-muted">{c.settling}</p> : (
        <>
          {b.effectiveMinutes !== null && (
            <p className="text-center text-[13px] leading-6 text-muted">
              {fmt(t.bookings.effective, { n: b.effectiveMinutes })}
              {b.order && b.order.refunded > 0 && ` · ${fmt(t.bookings.refunded, { n: yen(b.order.refunded, locale) })}`}
            </p>
          )}
          {b.referral && (
            <div className="glass flex items-center gap-3 rounded-[20px] px-4 py-3 text-[14px]">
              <span className="flex-1">{t.bookings.referral}</span>
              <Link href={href("/talk?type=counsel")} className="font-semibold text-tab">{t.bookings.toCounsel}</Link>
            </div>
          )}
          {b.canReview ? <AfterTalk booking={b} update={booking.setData} /> : (
            <Link href={href(`/talk/bookings/${r.code}`)} className="btn-ghost glass w-full">{c.detail}</Link>
          )}
        </>
      )}
      {r.messages.length > 0 && (
        <details className="glass rounded-[24px] px-5 py-2">
          <summary className="min-h-11 cursor-pointer content-center text-[14px] text-tab">{c.transcript}</summary>
          <p className="text-[12px] leading-5 text-soft">{t.room.closed}</p>
          <Messages messages={r.messages} mine={r.role} />
        </details>
      )}
    </div>
  );
}

function Messages({ messages, mine }: { messages: Msg[]; mine: RoomView["role"] }) {
  const { locale } = useI18n();
  return (
    <div className="flex flex-col gap-2 py-2">
      {messages.map((m) => (
        <div key={m.id} className={`flex flex-col ${m.sender === mine ? "items-end" : "items-start"}`}>
          <p
            className={`max-w-[80%] whitespace-pre-wrap rounded-[18px] px-4 py-2 text-[15px] leading-6 [overflow-wrap:anywhere] ${
              m.sender === mine ? "bg-[linear-gradient(180deg,var(--primary-from),var(--primary-to))] text-[var(--on-primary)]" : "glass"
            }`}
          >
            {m.body}
          </p>
          <span className="mt-0.5 text-[12px] text-soft">{formatClock(m.at, locale)}</span>
        </div>
      ))}
    </div>
  );
}

function Chat({ room, onSent, onError }: { room: RoomView; onSent: (m: Msg, crisis: boolean) => void; onError: (e: string) => void }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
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
        <Messages messages={room.messages} mine={room.role} />
        <div ref={end} />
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
