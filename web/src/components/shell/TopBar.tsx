"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";

/** 二级页面的顶栏：左侧返回，中间标题，右侧默认是紧急帮助 */
export function TopBar({
  title,
  heading = true,
  backHref,
  right,
  onDark = false,
  confirmLeave,
  onBack,
}: {
  title: string;
  /** 正文里另有更具体的主标题时设为 false，一页只留一个 h1 */
  heading?: boolean;
  backHref?: string;
  right?: ReactNode;
  onDark?: boolean;
  /** 设置后，返回前先让用户确认（例如测评没答完） */
  confirmLeave?: string;
  /** 页面内还有上一步时（例如从结果回到选择），返回键回到上一步 */
  onBack?: () => void;
}) {
  const router = useRouter();
  const { t, href } = useI18n();
  const Title = heading ? "h1" : "p";
  const color = onDark ? "text-[var(--hero-ink)]" : "text-ink";
  return (
    <header className={`detail-bar relative z-10 grid items-center px-2 pt-[env(safe-area-inset-top)] ${color}`}>
      <button
        type="button"
        aria-label={t.common.back}
        onClick={() => {
          if (confirmLeave && !window.confirm(confirmLeave)) return;
          if (onBack) onBack();
          else if (backHref) router.push(backHref);
          else if (window.history.length > 1) router.back();
          else router.push(href("/"));
        }}
        className="flex size-11 items-center justify-center rounded-full"
      >
        <Icon name="chevronLeft" size={24} />
      </button>
      <Title className="min-w-0 text-center text-[17px] font-semibold leading-snug [overflow-wrap:anywhere]">{title}</Title>
      <div className="ml-auto flex min-w-11 justify-end pr-1">
        {right ?? (
          <Link href={href("/help")} aria-label={t.common.help} className="flex size-11 items-center justify-center rounded-full">
            <Icon name="lifebuoy" size={21} />
          </Link>
        )}
      </div>
    </header>
  );
}
