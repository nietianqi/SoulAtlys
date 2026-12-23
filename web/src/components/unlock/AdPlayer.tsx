"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { useI18n, fmt } from "@/i18n/provider";
import { unlock } from "@/i18n/unlock";
import { features } from "@/lib/stage";

/** 每条放多久 */
const SLIDE = 10;
const STEP = 200;

/**
 * 站内自己的广告：只介绍站内已有的功能，和这次的牌、测评结果无关。
 * 切到别的页面时停下来不计时；随时可以关，关了不解锁。
 */
export function AdPlayer({ seconds, talk, claim, close }: {
  seconds: number;
  /** 可以介绍倾诉咨询。占卜结果旁边不推荐咨询 */
  talk: boolean;
  claim: () => void;
  close: () => void;
}) {
  const { locale } = useI18n();
  const u = unlock[locale].ad;
  const dialog = useRef<HTMLDialogElement>(null);
  const [watched, tick] = useState(0);
  const [asking, ask] = useState(false);
  const [hidden, hide] = useState(false);
  const over = watched >= seconds * 1000;
  const paused = asking || hidden;
  const slides = [talk && features.services && u.house.TALK, u.house.NOTES, features.community && u.house.COMMUNITY].filter((x) => !!x);
  const slide = slides[Math.floor(watched / 1000 / SLIDE) % slides.length];

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const seen = () => hide(document.hidden);
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      el.close();
    };
  }, []);

  useEffect(() => {
    if (paused || over) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      // 电脑休眠后醒来时间会跳一大段，不算进去
      const passed = Math.min(now - last, STEP * 5);
      last = now;
      tick((n) => n + passed);
    }, STEP);
    return () => window.clearInterval(timer);
  }, [paused, over]);

  const latest = useRef(claim);
  useEffect(() => {
    latest.current = claim;
  });
  useEffect(() => {
    if (over) latest.current();
  }, [over]);

  const left = Math.max(0, Math.ceil(seconds - watched / 1000));
  return (
    <dialog ref={dialog} aria-label={u.label} onCancel={(e) => {
      e.preventDefault();
      if (!over) ask(true);
    }} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-bg text-ink">
      <div className="mx-auto flex min-h-full max-w-[430px] flex-col gap-6 px-6 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
        <div className="flex min-h-11 items-center justify-between text-[14px]">
          <span className="rounded-md bg-[var(--chip-on)] px-2 py-0.5 text-[13px]">{u.label}</span>
          <span className="tabular-nums" role="timer">{over ? u.claiming : fmt(u.left, { n: left })}</span>
          <button type="button" aria-label={u.leave} disabled={over} onClick={() => ask(true)} className="grid size-11 place-items-center disabled:opacity-0">
            <Icon name="close" />
          </button>
        </div>
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-[var(--line)]">
          <span className="block h-full bg-tab" style={{ width: `${Math.min(100, watched / seconds / 10)}%` }} />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <span className="glass grid size-24 place-items-center rounded-full text-accent">
            <Icon name={slide === u.house.TALK ? "heart" : slide === u.house.NOTES ? "pen" : "people"} size={40} />
          </span>
          <h2 className="serif text-[24px] font-bold">{slide[0]}</h2>
          <p className="max-w-[20rem] text-[15px] leading-7 text-muted">{slide[1]}</p>
        </div>
        <div className="min-h-32">
          {asking && !over ? (
            <div role="alert" className="flex flex-col gap-3 text-center">
              <p className="text-[14px]">{u.ask}</p>
              <button type="button" className="btn-primary" onClick={() => ask(false)}>{u.stay}</button>
              <button type="button" className="min-h-11 text-[14px] text-muted" onClick={close}>{u.leave}</button>
            </div>
          ) : hidden && <p role="status" className="text-center text-[14px] text-muted">{u.paused}</p>}
        </div>
      </div>
    </dialog>
  );
}
