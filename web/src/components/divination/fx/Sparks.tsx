"use client";

import { useEffect, useRef } from "react";
import fx from "./fx.module.css";

/** 一颗带光晕的四角星，先画好再反复贴，省去每帧算渐变 */
function star(color: string) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 48;
  const c = sprite.getContext("2d")!;
  c.translate(24, 24);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, 24);
  light.addColorStop(0, color);
  light.addColorStop(0.3, color + "66");
  light.addColorStop(1, color + "00");
  c.fillStyle = light;
  c.fillRect(-24, -24, 48, 48);
  c.fillStyle = "#fffaf0";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 3 : 17;
    c.lineTo(r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4));
  }
  c.fill();
  return sprite;
}

/**
 * 星屑。默认从中心迸开一次，播完就停；gather 时不断向中心汇聚，直到卸载。
 * delay 是迸开前等几秒，用来对上翻牌、落骰的时刻。
 */
export function Sparks({ gather = false, delay = 0, className = "" }: { gather?: boolean; delay?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const size = canvas.clientWidth;
    const ratio = Math.min(window.devicePixelRatio, 2);
    canvas.width = canvas.height = Math.round(size * ratio);
    c.setTransform(ratio, 0, 0, ratio, canvas.width / 2, canvas.height / 2);

    const sprites = ["#f1b942", "#ffd987", "#8492ff"].map(star);
    const bits = Array.from({ length: gather ? 32 : 46 }, (_, i) => ({
      sprite: sprites[i % sprites.length],
      angle: Math.random() * Math.PI * 2,
      turn: Math.random() - 0.5,
      reach: size * (0.2 + Math.random() * 0.28),
      width: size * (0.025 + Math.random() * 0.05),
      start: gather ? Math.random() : delay + Math.random() * 0.12,
      life: (gather ? 1.2 : 0.7) + Math.random() * 0.6,
    }));

    let frame = 0;
    const begin = performance.now();
    const draw = (now: number) => {
      const t = (now - begin) / 1000;
      let alive = gather;
      c.clearRect(-size / 2, -size / 2, size, size);
      for (const b of bits) {
        const p = gather ? (b.start + t / b.life) % 1 : (t - b.start) / b.life;
        if (p >= 1) continue;
        alive = true;
        if (p < 0) continue;
        const far = b.reach * (gather ? 1 - p : 1 - (1 - p) ** 3);
        const angle = b.angle + b.turn * p * (gather ? 3 : 0.7);
        const w = b.width * (gather ? 0.5 + p / 2 : 1 - p * 0.6);
        c.globalAlpha = gather ? Math.sin(Math.PI * p) : 1 - p * p;
        c.drawImage(b.sprite, Math.cos(angle) * far - w / 2, Math.sin(angle) * far - w / 2 + (gather ? 0 : p * p * size * 0.05), w, w);
      }
      if (alive) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [gather, delay]);

  return <canvas ref={ref} aria-hidden="true" className={`${fx.sparks} ${className}`} />;
}
