// 谷歌激励广告：AdSense 的激励广告单元，或 Ad Manager 的网页激励广告位。用户点了“看广告”才加载脚本，平时不连谷歌。
// 两种都只要非个性化广告，不附带牌、问题或测评结果。AdSense 会读到当前页面的地址；Ad Manager 上报的地址改成站点首页。

import { ADSENSE, adsenseQueue, load, testing, withdraw } from "./googleScript.ts";

type Rewarded = { show(closed: (result: { status: string }) => void): void; disposeAd?: () => void };

type Slot = { addService(service: unknown): Slot };
type SlotEvent = { slot: Slot; isEmpty?: boolean; makeRewardedVisible?: () => void };
type PubAds = {
  addEventListener(type: string, listener: (e: SlotEvent) => void): void;
  removeEventListener(type: string, listener: (e: SlotEvent) => void): void;
  setPrivacySettings(settings: { nonPersonalizedAds: boolean }): void;
};
type Gpt = {
  cmd: { push(run: () => void): void };
  enums: { OutOfPageFormat: { REWARDED: number } };
  defineOutOfPageSlot(unit: string, format: number): Slot | null;
  pubads(): PubAds;
  setConfig(config: object): void;
  enableServices(): void;
  display(slot: Slot): void;
  destroySlots(slots: Slot[]): boolean;
};

/** GRANTED 看完了；CLOSED 中途关掉；EMPTY 没有合适的广告或加载不了，改放站内广告 */
export type Outcome = "GRANTED" | "CLOSED" | "EMPTY";

const GPT = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";
/** 这么久还没准备好就不等了 */
const WAIT = 8000;
let started = false;

function tag(): Gpt {
  const w = window as unknown as { googletag?: Gpt };
  w.googletag ??= { cmd: [] } as unknown as Gpt;
  return w.googletag;
}

export function showRewarded(ticket: { provider: string; unit: string | null }): Promise<Outcome> {
  if (!ticket.unit) return Promise.resolve("EMPTY");
  return ticket.provider === "ADSENSE" ? adsense(ticket.unit) : adManager(ticket.unit);
}

/** unit 写成 ca-pub-发布商编号/广告单元编号 */
function adsense(unit: string): Promise<Outcome> {
  const [client, slot] = unit.split("/");
  const queue = adsenseQueue();
  return new Promise((resolve) => {
    let over = false;
    const entry = {
      params: {
        google_ad_slot: slot,
        google_ad_format: "rewarded",
        google_ad_loaded_callback: (ad: Rewarded | null) => {
          if (over) return ad?.disposeAd?.();
          if (!ad) return finish("EMPTY");
          window.clearTimeout(timer);
          try {
            ad.show(({ status }) => finish(status === "viewed" ? "GRANTED" : status === "dismissed" ? "CLOSED" : "EMPTY"));
          } catch {
            finish("EMPTY");
          }
        },
      },
    };
    const timer = window.setTimeout(() => finish("EMPTY"), WAIT);
    function finish(outcome: Outcome) {
      if (over) return;
      over = true;
      window.clearTimeout(timer);
      withdraw(queue, entry);
      resolve(outcome);
    }
    try {
      queue.push(entry);
      load(ADSENSE + client, () => finish("EMPTY"), testing());
    } catch {
      finish("EMPTY");
    }
  });
}

function adManager(unit: string): Promise<Outcome> {
  return new Promise((resolve) => {
    let slot: Slot | null = null;
    let granted = false;
    let over = false;
    const timer = window.setTimeout(() => finish("EMPTY"), WAIT);
    const on: Record<string, (e: SlotEvent) => void> = {
      rewardedSlotReady: (e) => {
        if (e.slot !== slot || over) return;
        window.clearTimeout(timer);
        e.makeRewardedVisible?.();
      },
      rewardedSlotGranted: (e) => {
        if (e.slot === slot) granted = true;
      },
      rewardedSlotClosed: (e) => {
        if (e.slot === slot) finish(granted ? "GRANTED" : "CLOSED");
      },
      slotRenderEnded: (e) => {
        if (e.slot === slot && e.isEmpty) finish("EMPTY");
      },
    };
    function finish(outcome: Outcome) {
      if (over) return;
      over = true;
      window.clearTimeout(timer);
      if (slot) {
        const g = tag();
        for (const [type, listener] of Object.entries(on)) g.pubads().removeEventListener(type, listener);
        g.destroySlots([slot]);
      }
      resolve(outcome);
    }
    load(GPT, () => finish("EMPTY"));
    tag().cmd.push(() => {
      if (over) return;
      try {
        const g = tag();
        // 浏览器或页面不支持时返回 null
        slot = g.defineOutOfPageSlot(unit, g.enums.OutOfPageFormat.REWARDED);
        if (!slot) return finish("EMPTY");
        slot.addService(g.pubads());
        for (const [type, listener] of Object.entries(on)) g.pubads().addEventListener(type, listener);
        if (!started) {
          g.pubads().setPrivacySettings({ nonPersonalizedAds: true });
          g.setConfig({
            privacyTreatments: { treatments: ["disablePersonalization"] },
            adsenseAttributes: { page_url: window.location.origin },
          });
          g.enableServices();
          started = true;
        }
        g.display(slot);
      } catch {
        finish("EMPTY");
      }
    });
  });
}
