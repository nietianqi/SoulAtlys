"use client";

import { useEffect, useRef } from "react";

/** 星点散开的深度，和看过去的距离 */
const DEPTH = 8;
const EYE = 10;

/** 一颗星的光晕，先画好一张，之后每颗都用它 */
function glow(): HTMLCanvasElement {
  const size = 32;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const shade = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, alpha] of [[0, 1], [0.25, 0.84], [0.5, 0.5], [0.75, 0.16], [1, 0]]) shade.addColorStop(at, `rgba(255,245,224,${alpha})`);
  g.fillStyle = shade;
  g.fillRect(0, 0, size, size);
  return c;
}

/**
 * 星空层：缓慢旋转、闪烁的星点，用普通画布画，不用三维库。每秒画 30 帧，滚出屏幕或换到别的页面就停，
 * 把主线程留给点击和换页。用户设置了“减少动态效果”时只画一帧。
 */
export function StarField({ count = 260, className = "" }: { count?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const pen = canvas?.getContext("2d");
    if (!canvas || !pen) return;
    const star = glow();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ratio = Math.min(window.devicePixelRatio, 2);
    let stars: { x: number; y: number; z: number; phase: number; size: number }[] = [];
    let frame = 0;
    let drawn = -Infinity;
    let seen = false;
    const start = performance.now();

    const scatter = () => {
      // 画面很宽时把星点铺到两侧，密度不变。整片会慢慢旋转，所以高度也要铺够
      const wide = Math.max(26, (14 * canvas.width) / canvas.height);
      const tall = wide > 26 ? wide : 16;
      const total = Math.min(1200, Math.round((count * wide * tall) / (26 * 16)));
      stars = Array.from({ length: total }, () => {
        const phase = Math.random() * Math.PI * 2;
        return { x: (Math.random() - 0.5) * wide, y: (Math.random() - 0.5) * tall, z: (Math.random() - 0.5) * DEPTH, phase, size: (1.4 + 2.2 * ((phase * 3.7) % 1)) * ratio * 8 };
      });
    };

    const draw = () => {
      const t = (performance.now() - start) / 1000;
      const { width, height } = canvas;
      const near = height / 2 / Math.tan(Math.PI / 6);
      const [cz, sz] = [Math.cos(t * 0.01), Math.sin(t * 0.01)];
      const tilt = Math.sin(t * 0.05) * 0.05;
      const [cy, sy] = [Math.cos(tilt), Math.sin(tilt)];
      pen.clearRect(0, 0, width, height);
      pen.globalCompositeOperation = "lighter";
      for (const s of stars) {
        const x = s.x * cz - s.y * sz;
        const y = s.x * sz + s.y * cz;
        const away = EYE - (s.z * cy - x * sy);
        const size = s.size / away;
        pen.globalAlpha = 0.55 + 0.45 * Math.sin(t * 1.4 + s.phase);
        pen.drawImage(star, width / 2 + ((x * cy + s.z * sy) * near) / away - size / 2, height / 2 - (y * near) / away - size / 2, size, size);
      }
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - drawn < 30) return;
      drawn = now;
      draw();
    };

    const sizes = new ResizeObserver(() => {
      const width = Math.round((canvas.clientWidth || 1) * ratio);
      const height = Math.round((canvas.clientHeight || 1) * ratio);
      if (canvas.width === width && canvas.height === height && stars.length) return;
      canvas.width = width;
      canvas.height = height;
      scatter();
      if (reduce || !seen) draw();
    });
    sizes.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      seen = entry.isIntersecting && !reduce;
      if (seen) frame = requestAnimationFrame(loop);
    });
    watcher.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      watcher.disconnect();
    };
  }, [count]);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
