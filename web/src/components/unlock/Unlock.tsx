"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { ads } from "@/i18n/ads";
import { payment } from "@/i18n/payment";
import { fmt, useI18n } from "@/i18n/provider";
import { unlock } from "@/i18n/unlock";
import { api, ApiError } from "@/lib/api";
import { scratch, useOnLeave } from "@/lib/hooks";
import { showRewarded } from "@/lib/rewardedAd";
import { useSession } from "@/lib/session";
import { yen } from "@/lib/talk";
import { canClaimAgain, payStep, unlockError, type AdTicket, type Offer } from "@/lib/unlock";
import { AdPlayer } from "./AdPlayer";

export const price = (n: number, locale: string) => "¥" + yen(n, locale);

/** 打开付款页。返回错误文字；已经离开本页时返回 null */
export function usePay() {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  return async (item: Offer["item"], target: string): Promise<{ error: string; stale: boolean } | null> => {
    const u = unlock[locale];
    try {
      const paid = await api<{ next: string }>("/unlocks/pay", { method: "POST", locale, body: { item, target } });
      const step = payStep(paid.next);
      if (!step) return { error: t.common.error, stale: false };
      if (step.external) window.location.assign(step.to);
      else router.push(href(step.to));
      return null;
    } catch (e) {
      return { error: unlockError(u, t.common.error, e), stale: e instanceof ApiError && e.code === "UNLOCK_NOT_NEEDED" };
    }
  };
}

/** 二选一：单次付费，或者看一段广告。两种方式并排放，不催促，也不按结果的好坏换说法 */
export function Unlock({ offer, update, reload, back, extra }: {
  offer: Offer;
  /** 看完广告后服务端返回的新状态 */
  update: (o: Offer) => void;
  reload: () => void;
  /** 登录后回到哪一页 */
  back: string;
  extra?: ReactNode;
}) {
  const { t, href, locale } = useI18n();
  const { user } = useSession();
  const u = unlock[locale];
  const buy = usePay();
  const [busy, wait] = useState<"pay" | "ad" | null>(null);
  const [error, fail] = useState<string | null>(null);
  const [playing, play] = useState<AdTicket | null>(null);
  const [unclaimed, keep] = useState<{ id: string; house: boolean } | null>(null);
  const away = useRef(false);
  const { item, target, pay, ad } = offer;
  const disclosure = process.env.NEXT_PUBLIC_BOOKING_DISCLOSURE_URL;

  useEffect(() => {
    away.current = false;
    // 从收款页按返回键回来时，页面可能原样恢复，按钮要能再点
    const shown = () => wait(null);
    window.addEventListener("pageshow", shown);
    return () => {
      away.current = true;
      window.removeEventListener("pageshow", shown);
    };
  }, []);
  useOnLeave(() => {
    wait(null);
    play(null);
  });

  const claim = async (id: string, house: boolean) => {
    keep(null);
    wait("ad");
    try {
      update(await api<Offer>(`/unlocks/ad/${id}/done`, { method: "POST", locale, body: { house } }));
    } catch (e) {
      fail(unlockError(u, t.common.error, e));
      if (canClaimAgain(e)) keep({ id, house });
    } finally {
      play(null);
      wait(null);
    }
  };

  const watch = async () => {
    if (busy) return;
    wait("ad");
    fail(null);
    keep(null);
    try {
      const ticket = await api<AdTicket>("/unlocks/ad", { method: "POST", locale, body: { item, target } });
      if (away.current) return;
      if (ticket.provider !== "HOUSE") {
        const outcome = await showRewarded(ticket);
        if (away.current) return;
        if (outcome === "GRANTED") return await claim(ticket.id, false);
        if (outcome === "CLOSED") return fail(u.unfinished);
      }
      play(ticket);
    } catch (e) {
      fail(unlockError(u, t.common.error, e));
      if (e instanceof ApiError && e.status < 500) reload();
    } finally {
      wait(null);
    }
  };

  const checkout = async () => {
    if (busy) return;
    wait("pay");
    fail(null);
    const problem = await buy(item, target);
    if (!problem) return;
    fail(problem.error);
    if (problem.stale) reload();
    wait(null);
  };

  const row = "glass-strong flex min-h-16 w-full items-center gap-3 rounded-[18px] px-4 py-3 text-left disabled:opacity-55";
  const option = (icon: "lock" | "sparkle", title: string, detail: string) => <>
    <Icon name={icon} size={18} className="shrink-0 text-tab" />
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <strong className="text-[16px] font-semibold">{title}</strong>
      <span className="text-[13px] leading-5 text-muted">{detail}</span>
    </span>
  </>;
  const paidDetail = pay && fmt(u.paid[item], { n: pay.uses, days: pay.days });
  const google = !!ad && ad.provider !== "HOUSE";
  const adTitle = ad && fmt(google ? u.about : u.watch, { n: ad.seconds });
  const adDetail = ad && (ad.left > 0 ? `${fmt(u.got[item], { hours: ad.hours })} · ${fmt(u.left, { n: ad.left })}` : u.none);

  return (
    <section aria-label={u.name[item]} className="glass flex flex-col gap-3 rounded-[24px] p-5">
      <h2 className="serif text-[19px] font-semibold">{u.name[item]}</h2>
      <p className="text-[14px] leading-6 text-muted">{pay || ad ? u.lead[item] : u.errors.SALES_CLOSED}</p>
      {item === "REPORT" && <p className="text-[13px] leading-6 text-muted">{u.complete}</p>}
      {user ? <>
        {pay && <button type="button" name="pay" className={row} disabled={!!busy} onClick={checkout}>
          {option("lock", busy === "pay" ? u.opening : fmt(u.pay, { price: price(pay.amount, locale) }), paidDetail!)}
          <Icon name="chevronRight" size={16} className="shrink-0" />
        </button>}
        {ad && <button type="button" name="ad" className={row} disabled={!!busy || ad.left <= 0} onClick={watch}>
          {option("sparkle", busy === "ad" ? u.preparing : adTitle!, adDetail!)}
          <Icon name="chevronRight" size={16} className="shrink-0" />
        </button>}
      </> : (pay || ad) && <>
        <ul className="flex flex-col gap-2">
          {pay && <li className={row}>{option("lock", fmt(u.pay, { price: price(pay.amount, locale) }), paidDetail!)}</li>}
          {ad && <li className={row}>{option("sparkle", adTitle!, fmt(u.got[item], { hours: ad.hours }))}</li>}
        </ul>
        <Link href={href("/login")} onClick={() => scratch.set("returnTo", back)} className="btn-primary">{u.login}</Link>
      </>}
      {error && <p role="alert" className="text-[14px] text-danger">{error}</p>}
      {unclaimed && <button type="button" className="btn-ghost glass" disabled={!!busy} onClick={() => claim(unclaimed.id, unclaimed.house)}>{u.claim}</button>}
      {extra}
      {offer.membership && <Link href={href("/growth")} className="flex min-h-11 items-center justify-between text-[14px] text-tab">
        {u.member}<Icon name="chevronRight" size={16} />
      </Link>}
      {(pay || google) && <p className="text-[12px] leading-5 text-muted">
        {pay && u.once} {google && <>{u.google} <Link className="text-tab underline" href={href("/ads")}>{ads[locale].title}</Link></>}{" "}
        {pay && disclosure?.startsWith("https://") && <a className="text-tab underline" target="_blank" rel="noopener noreferrer" href={disclosure}>{payment[locale].disclosure} ↗</a>}
      </p>}
      {playing && <AdPlayer seconds={playing.seconds} talk={item === "REPORT"} claim={() => claim(playing.id, true)} close={() => {
        play(null);
        fail(u.unfinished);
      }} />}
    </section>
  );
}
