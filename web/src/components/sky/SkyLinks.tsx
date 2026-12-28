import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";

/** 页面底部通往相关页面的几个入口。电脑上两个一行 */
export function SkyLinks({ items }: { items: { href: string; icon: IconName; name: string; note?: string }[] }) {
  return (
    <ul className={`flex flex-col gap-2.5 ${items.length > 1 ? "lg:grid lg:grid-cols-2" : ""}`}>
      {items.map(({ href, icon, name, note }) => (
        <li key={href}>
          <Link href={href} className="glass flex h-full min-h-14 items-center gap-3 rounded-[22px] px-4 py-3">
            <Icon name={icon} size={22} className="shrink-0 text-accent" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold">{name}</span>
              {note && <span className="text-[13px] leading-5 text-muted">{note}</span>}
            </span>
            <Icon name="chevronRight" size={18} className="shrink-0" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
