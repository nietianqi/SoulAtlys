"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";

/** 筛选用的小圆角按钮 */
export function Chip({
  active,
  onClick,
  children,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-[13px] transition disabled:opacity-40 ${
        active ? "bg-[var(--chip-on)] font-semibold text-ink ring-1 ring-[var(--glass-border)]" : "text-muted"
      }`}
    >
      {children}
    </button>
  );
}

/** 两到三段的切换 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="glass flex rounded-full p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 flex-1 rounded-full text-[15px] transition ${
            value === o.value ? "bg-[var(--glass-strong)] font-semibold shadow-[var(--glass-shadow)]" : "text-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Notice({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "danger" | "accent" }) {
  const color = tone === "danger" ? "text-danger" : tone === "accent" ? "text-accent" : "text-muted";
  return <p className={`glass rounded-[18px] px-4 py-3 text-[13px] leading-6 ${color}`}>{children}</p>;
}

/** 还没有内容时：说明这里以后会有什么，能做点什么的再给一个按钮 */
export function Empty({ icon, children, action }: { icon: IconName; children: ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-[var(--chip-on)] text-tab"><Icon name={icon} size={24} /></span>
      <p className="max-w-sm text-[15px] leading-7 text-muted text-balance [&:lang(ko)]:break-keep">{children}</p>
      {action && <Link href={action.href} className="btn-ghost glass mt-1">{action.label}</Link>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="serif text-[18px] font-semibold tracking-wide">{children}</h2>
      {right}
    </div>
  );
}

/** 服务者头像：名字首字 */
export function Glyph({ text, size = 52 }: { text: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className="serif flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(160deg,var(--primary-from),var(--primary-to))] font-semibold text-[var(--on-primary)] shadow-[var(--primary-glow)]"
    >
      {text}
    </span>
  );
}

const avatarStyle: Record<string, { glyph: string; from: string; to: string }> = {
  moon: { glyph: "☾", from: "#7c8cf0", to: "#3d4ec4" },
  star: { glyph: "✦", from: "#f1c27d", to: "#c48a3a" },
  leaf: { glyph: "❦", from: "#8fd3a8", to: "#3f8f63" },
  wave: { glyph: "≋", from: "#7cc8e8", to: "#2f7fa8" },
  cloud: { glyph: "☁", from: "#c3c8de", to: "#7d84a8" },
  flower: { glyph: "✿", from: "#f3a6c0", to: "#c25d82" },
  bird: { glyph: "⌒", from: "#b9a3f0", to: "#6f53c4" },
  mountain: { glyph: "⛰", from: "#a7b8a0", to: "#5f7356" },
};

/** 社区头像：预设图案，不上传图片 */
export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const s = avatarStyle[name] ?? avatarStyle.moon;
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.55, background: `linear-gradient(160deg, ${s.from}, ${s.to})` }}
      className="flex shrink-0 items-center justify-center rounded-full leading-none text-white"
    >
      {s.glyph}
    </span>
  );
}
