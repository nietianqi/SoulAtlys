"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TopBar } from "@/components/shell/TopBar";
import { Empty } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/provider";
import { api } from "@/lib/api";
import { formatDate, scratch, useApi } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { formatSlot, reasonText, yen, type Inbox, type NotificationItem } from "@/lib/talk";

/** 站内通知（PRD：提醒为站内加邮件，不做推送）。打开页面即视为已读 */
export default function NotificationsPage() {
  const { t, href, locale } = useI18n();
  const { user, ready } = useSession();
  const { data } = useApi<Inbox>(user ? "/notifications" : null, locale);
  const unread = data?.unread ?? 0;

  useEffect(() => {
    if (unread > 0) api("/notifications/read", { method: "POST" }).catch(() => undefined);
  }, [unread]);

  const text = (n: NotificationItem) => {
    const template = (t.notify.kinds as Record<string, string>)[n.kind] ?? t.notify.other;
    const params: Record<string, string> = { ...n.params };
    if (params.at) params.at = formatSlot(params.at, locale);
    if (params.amount) params.amount = yen(Number(params.amount), locale);
    const reason = reasonText(t, params.reason);
    return reason ? `${fmt(template, params)} · ${reason}` : fmt(template, params);
  };

  return (
    <main className="flex min-h-dvh flex-col">
      <TopBar title={t.notify.title} backHref={href("/")} />
      <div className="flex flex-col gap-2 px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
        {ready && !user && (
          <Link href={href("/login")} onClick={() => scratch.set("returnTo", "/notifications")} className="btn-primary mt-8 self-center">
            {t.login.submit}
          </Link>
        )}
        {data?.items.length === 0 && <Empty icon="bell">{t.notify.empty}</Empty>}
        <ul className="flex flex-col gap-2">
          {data?.items.map((n) => {
            const body = (
              <>
                {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-[var(--tab-active)]" />}
                <span className="flex flex-1 flex-col gap-0.5">
                  <span className="text-[15px] leading-6">{text(n)}</span>
                  <span className="text-[12px] text-soft">{formatDate(n.createdAt, locale)}</span>
                </span>
              </>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  <Link href={href(n.link)} className="glass flex gap-2 rounded-[18px] px-4 py-3">
                    {body}
                  </Link>
                ) : (
                  <div className="glass flex gap-2 rounded-[18px] px-4 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
