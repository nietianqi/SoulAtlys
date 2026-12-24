"use client";

import { createContext, use, type ReactNode } from "react";
import { Icon } from "@/components/icons";

/** 工具已经出了结果，下面的说明收起来，点开还能看。由各工具包在 children 外面 */
export const Folded = createContext(false);

/** 没有结果时整段直接显示；有结果时收成一行，写明里面有什么 */
export function GuideFold({ title, more, children }: { title: string; more?: string; children: ReactNode }) {
  if (!use(Folded)) return children;
  return (
    <details className="group relative z-10 px-5 pb-6 pt-2">
      <summary className="glass flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-[22px] px-5 py-3 text-left [&::-webkit-details-marker]:hidden [&:lang(ko)]:break-keep">
        <Icon name="book" size={20} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-6">{more ?? title}</span>
          {more && <span className="block text-[13px] leading-5 text-muted">{title}</span>}
        </span>
        <Icon name="chevronRight" size={18} className="shrink-0 text-soft transition-transform group-open:rotate-90" />
      </summary>
      <div className="-mx-5">{children}</div>
    </details>
  );
}
