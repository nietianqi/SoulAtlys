"use client";

import Link from "next/link";
import { tone, topicColor } from "@/components/community/PostTile";
import { caring } from "@/i18n/caring";
import { useI18n } from "@/i18n/provider";
import type { TopicCode } from "@/lib/talk";

/** 今天的话题：匿名回答，或看看大家怎么说。more 为 false 时已经在话题页，不再放“看看大家怎么说” */
export function TopicCard({ topic, today = true, more = true }: { topic: TopicCode; today?: boolean; more?: boolean }) {
  const { href, locale } = useI18n();
  const c = caring[locale].topic;
  return (
    <section aria-labelledby="topic" style={tone(topicColor)} className="tone flex flex-col gap-3 rounded-[20px] px-4 py-3.5">
      <p className="text-[13px] font-semibold opacity-80">{today ? c.today : c.title}</p>
      <h2 id="topic" className="serif text-[18px] font-semibold leading-7 break-keep [overflow-wrap:anywhere]">
        {c.questions[topic]}
      </h2>
      <div className="flex gap-2 text-[13px] font-semibold">
        <Link
          href={href(`/community/new?topic=${topic}`)}
          className="tone-solid flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-center leading-5 break-keep"
        >
          {c.answer}
        </Link>
        {more && (
          <Link href={href(`/community/topic?topic=${topic}`)} className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-white/60 px-3 night:bg-white/10 text-center leading-5 break-keep">
            {c.read}
          </Link>
        )}
      </div>
    </section>
  );
}
