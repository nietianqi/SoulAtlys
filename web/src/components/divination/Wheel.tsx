"use client";

import { useImperativeHandle, useRef, type Ref } from "react";
import fx from "./fx/fx.module.css";
import { Sparks } from "./fx/Sparks";

const R = 100;

/** spin 转到第 index 格，停下以后才返回；calm 是用户关掉了动画，只转一圈 */
export type WheelHandle = { spin: (index: number, calm: boolean) => Promise<void> };

/** 转盘上最多显示 6 个字，完整文字在选项列表和结果里 */
function short(label: string): string {
  const chars = Array.from(label);
  return chars.length > 6 ? `${chars.slice(0, 5).join("")}…` : label;
}

function point(angle: number, radius: number): [number, number] {
  const rad = ((angle - 90) * Math.PI) / 180;
  return [radius * Math.cos(rad), radius * Math.sin(rad)];
}

/**
 * 命运转盘的盘面。第 i 格从正上方顺时针占 [i, i+1) × 360/n 度，盘面顺时针转动，
 * 指针固定在正上方。颜色跟随月白、夜空两套主题。用浏览器自带的动画，不为这一页装动画库。
 * 转动时边上的灯闪烁、指针被每一格拨动；won 是停下的那一格，会亮起来。
 */
export function Wheel({ labels, ref, size = 280, spinning = false, won = null }: { labels: string[]; ref: Ref<WheelHandle>; size?: number; spinning?: boolean; won?: number | null }) {
  const n = Math.max(labels.length, 2);
  const seg = 360 / n;
  const board = useRef<HTMLDivElement>(null);
  const hand = useRef<SVGSVGElement>(null);
  const turned = useRef(0);
  useImperativeHandle(ref, () => ({
    async spin(index, calm) {
      const from = turned.current;
      const to = targetRotation(from, index, n, calm ? 1 : 6, Math.random() * 2 - 1);
      const disc = board.current;
      if (!disc) return;
      turned.current = to;
      disc.style.transform = `rotate(${to}deg)`;
      const move = disc.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: calm ? 600 : 3400, easing: "cubic-bezier(0.12, 0.8, 0.2, 1)" });
      const follow = () => {
        const done = move.playState === "finished";
        const angle = done ? to : from + (to - from) * (move.effect?.getComputedTiming().progress ?? 0);
        const near = (angle % seg) / seg;
        if (hand.current) hand.current.style.transform = `translateX(-50%) rotate(${near > 0.86 ? (near - 0.86) * -170 : 0}deg)`;
        if (!done) requestAnimationFrame(follow);
      };
      follow();
      await move.finished;
    },
  }), [n, seg]);
  const fontSize = n <= 3 ? 15 : n <= 4 ? 13 : 11.5;

  return (
    <div className="relative" style={{ width: size, height: size + 14 }}>
      {/* 指针 */}
      <svg ref={hand} aria-hidden="true" viewBox="0 0 24 28" width="26" height="30" style={{ transform: "translateX(-50%)", transformOrigin: "50% 25%" }} className="absolute left-1/2 top-0 z-10 drop-shadow-md">
        <path d="M12 27 2 6a10 10 0 0 1 20 0z" className="fill-[var(--primary-to)] night:fill-[#e7c78d]" />
        <circle cx="12" cy="8" r="3.5" className="fill-white night:fill-[#1c150a]" />
      </svg>
      {won !== null && <Sparks />}

      <div ref={board} className="absolute inset-x-0 bottom-0" style={{ width: size, height: size }}>
        <svg aria-hidden="true" viewBox="-110 -110 220 220" width={size} height={size} className="drop-shadow-[0_18px_40px_rgba(40,50,120,0.25)] night:drop-shadow-[0_18px_40px_rgba(0,0,0,0.6)]">
          <defs>
            <linearGradient id="wheel-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6e3b4" />
              <stop offset="0.5" stopColor="#c89d55" />
              <stop offset="1" stopColor="#f2d9a0" />
            </linearGradient>
          </defs>
          <circle r={R + 7} fill="url(#wheel-gold)" />
          <circle r={R + 2} className="fill-[#f4f2fb] night:fill-[#0b0b0e]" />
          <g className={`${fx.bulbs} ${spinning ? fx.running : ""}`}>
            {Array.from({ length: 24 }, (_, i) => {
              const [x, y] = point(i * 15 + 7.5, R + 4.5);
              return <circle key={i} cx={x.toFixed(2)} cy={y.toFixed(2)} r="1.9" />;
            })}
          </g>
          {Array.from({ length: n }, (_, i) => {
            const [x1, y1] = point(i * seg, R);
            const [x2, y2] = point((i + 1) * seg, R);
            const tone = i % 3;
            const [lx, ly] = point((i + 0.5) * seg, R * 0.6);
            const label = labels[i] ?? "";
            return (
              <g key={i}>
                <path
                  d={`M0 0L${x1} ${y1}A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2}Z`}
                  className={
                    tone === 0
                      ? "fill-[#5767c2] night:fill-[#2a2416]"
                      : tone === 1
                        ? "fill-[#c9d0f6] night:fill-[#15140f]"
                        : "fill-[#8e9ae6] night:fill-[#3a301b]"
                  }
                  stroke="url(#wheel-gold)"
                  strokeWidth="1.2"
                />
                {won === i && <path d={`M0 0L${x1} ${y1}A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2}Z`} className={fx.won} fill="#ffd98a" fillOpacity=".6" />}
                <text
                  x={lx}
                  y={ly}
                  transform={`rotate(${(i + 0.5) * seg} ${lx} ${ly})`}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={fontSize}
                  fontWeight="600"
                  className={tone === 1 ? "fill-[#1b2150] night:fill-[#f4e3bd]" : "fill-white night:fill-[#f4e3bd]"}
                >
                  {short(label)}
                </text>
              </g>
            );
          })}
          <circle r="16" fill="url(#wheel-gold)" />
          <circle r="10" className="fill-[#f4f2fb] night:fill-[#0b0b0e]" />
        </svg>
      </div>
    </div>
  );
}

/** 让第 index 格的中心停在指针下：在当前角度上再转几圈，并在格子里随机偏一点 */
export function targetRotation(current: number, index: number, n: number, turns: number, jitter: number): number {
  const seg = 360 / n;
  const center = (index + 0.5) * seg + jitter * seg * 0.35;
  const want = (((360 - center) % 360) + 360) % 360;
  const now = ((current % 360) + 360) % 360;
  return current + turns * 360 + ((want - now + 360) % 360);
}
