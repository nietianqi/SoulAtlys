"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { useI18n } from "@/i18n/provider";
import { scratch } from "@/lib/hooks";
import { ASK_QUESTION, type Scene } from "@/lib/matter";

/** 一组可以点的句子。有 scene 时带着这个问题去抽一张牌，没有就复制（去掉两头的引号） */
export function PickList({ items, scene, copied }: { items: readonly string[]; scene?: Scene; copied: string }) {
  const { href } = useI18n();
  const router = useRouter();
  const [done, setDone] = useState(-1);

  const pick = async (i: number) => {
    if (scene) {
      // 问题只放在这次浏览里，到了那一页还能改
      scratch.set(ASK_QUESTION, items[i]);
      router.push(href(`/ask?scene=${scene}`));
      return;
    }
    try {
      await navigator.clipboard.writeText(items[i].replace(/^[“「]|[”」]$/g, ""));
      setDone(i);
    } catch {
      setDone(-1); // 浏览器不让复制时，文字本身可以选中
    }
  };

  return (
    <>
      <ul className="divide-y divide-[var(--glass-border)]">
        {items.map((item, i) => (
          <li key={item}>
            <button type="button" onClick={() => pick(i)} className="flex min-h-12 w-full select-text items-center gap-3 py-2.5 text-left text-[15px] leading-6 [&:lang(ko)]:break-keep">
              <span className="flex-1">{item}</span>
              {scene ? <Icon name="chevronRight" size={16} className="shrink-0 text-soft" /> : done === i && <span className="shrink-0 text-[13px] text-accent">{copied}</span>}
            </button>
          </li>
        ))}
      </ul>
      <span role="status" className="sr-only">{done >= 0 && copied}</span>
    </>
  );
}
